const mysql = require('mysql2/promise');
const NodeCache = require('node-cache');
const config = require('./config.json');
const dbConfig = {
    host: process.env.DB_HOST || config.dbHost,
    user: process.env.DB_USER || config.dbUser,
    password: process.env.DB_PASSWORD || config.dbPassword,
    database: process.env.DB_NAME || config.dbName,
    waitForConnections: true,
    connectionLimit: 20,
    queueLimit: 0,
    connectTimeout: 25000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    namedPlaceholders: true,
    multipleStatements: true
};

const pool = mysql.createPool(dbConfig);
const cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
const getCacheKey = (method, params) => `${method}:${JSON.stringify(params)}`;

function tableName(guildId) {
    return `balances_${guildId}`;
}

const database = {
    createGuildTable: async (guildId) => {
        try {
            await pool.execute(`
                CREATE TABLE IF NOT EXISTS \`${tableName(guildId)}\` (
                    userId VARCHAR(255) PRIMARY KEY,
                    balance BIGINT DEFAULT 0,
                    lastUpdated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_balance (balance)
                )
            `);
            console.log(`📦 Tabla creada para guild: ${guildId}`);
        } catch (error) {
            console.error(`Error creando tabla para guild ${guildId}:`, error);
        }
    },

    addBalance: async (userId, guildId, amount) => {
        try {
            await pool.execute(
                `INSERT INTO \`${tableName(guildId)}\` (userId, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = balance + ?`,
                [userId, amount, amount]
            );
            cache.del(getCacheKey('getBalance', [userId, guildId]));
            cache.del(getCacheKey('getAllBalances', guildId));
            cache.del(getCacheKey('getTotalBalance', guildId));
            return true;
        } catch (error) {
            console.error('Error en addBalance:', error);
            throw error;
        }
    },

    getBalance: async (userId, guildId) => {
        const cacheKey = getCacheKey('getBalance', [userId, guildId]);
        const cachedBalance = cache.get(cacheKey);
        if (cachedBalance !== undefined) return cachedBalance;

        try {
            const [rows] = await pool.execute(
                `SELECT balance FROM \`${tableName(guildId)}\` WHERE userId = ?`,
                [userId]
            );
            const balance = rows.length ? rows[0].balance : 0;
            cache.set(cacheKey, balance);
            return balance;
        } catch (error) {
            console.error('Error en getBalance:', error);
            throw error;
        }
    },

    getAllBalances: async (guildId) => {
        const cacheKey = getCacheKey('getAllBalances', guildId);
        const cachedBalances = cache.get(cacheKey);
        if (cachedBalances !== undefined) return cachedBalances;

        try {
            const [rows] = await pool.execute(
                `SELECT userId, balance FROM \`${tableName(guildId)}\` WHERE balance > 0 ORDER BY balance DESC LIMIT 1000`
            );
            cache.set(cacheKey, rows);
            return rows;
        } catch (error) {
            console.error('Error en getAllBalances:', error);
            throw error;
        }
    },

    getTotalBalance: async (guildId) => {
        const cacheKey = getCacheKey('getTotalBalance', guildId);
        const cachedTotal = cache.get(cacheKey);
        if (cachedTotal !== undefined) return cachedTotal;

        try {
            const [rows] = await pool.execute(
                `SELECT SUM(balance) as total FROM \`${tableName(guildId)}\``
            );
            const total = rows[0].total || 0;
            cache.set(cacheKey, total);
            return total;
        } catch (error) {
            console.error('Error en getTotalBalance:', error);
            throw error;
        }
    },

    setBalance: async (userId, guildId, amount) => {
        try {
            await pool.execute(
                `UPDATE \`${tableName(guildId)}\` SET balance = ? WHERE userId = ?`,
                [amount, userId]
            );
            cache.del(getCacheKey('getBalance', [userId, guildId]));
            cache.del(getCacheKey('getAllBalances', guildId));
            cache.del(getCacheKey('getTotalBalance', guildId));
            return true;
        } catch (error) {
            console.error('Error en setBalance:', error);
            throw error;
        }
    },

    clearCache: () => {
        cache.flushAll();
    },

    dropGuildTable: async (guildId) => {
        try {
            await pool.execute(`DROP TABLE IF EXISTS \`${tableName(guildId)}\``);
            console.log(`🗑️ Tabla eliminada para guild: ${guildId}`);
        } catch (error) {
            console.error(`Error eliminando tabla para guild ${guildId}:`, error);
        }
    }
};

module.exports = database;
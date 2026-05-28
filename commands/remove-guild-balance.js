const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t } = require('../configs/lang/index.js');

function getGuildBalancePath(guildId) {
  return path.join(__dirname, '..', 'local', guildId, 'guildBalance.json');
}

function loadGuildBalance(guildId) {
    try {
        const p = getGuildBalancePath(guildId);
        if (!fs.existsSync(p)) return { balance: 0 };
        return JSON.parse(fs.readFileSync(p, 'utf-8'));
    } catch (error) {
        console.error('Error al cargar guild balance:', error);
        return { balance: 0 };
    }
}

function saveGuildBalance(guildId, data) {
    try {
        const p = getGuildBalancePath(guildId);
        const dir = path.dirname(p);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error al guardar guild balance:', error);
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remove-guild-balance')
        .setDescription('Retira dinero del balance de la guild')
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('Cantidad de dinero a retirar')
                .setRequired(true)
                .setMinValue(1))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        try {
            const guildId = interaction.guildId;
            const cantidad = interaction.options.getInteger('cantidad');
            const guildBalance = loadGuildBalance(guildId);
            const oldBalance = guildBalance.balance;

            if (guildBalance.balance < cantidad) {
                const errorEmbed = new EmbedBuilder()
                    .setTitle(t(guildId, 'remove_guild_balance.error_insufficient_title'))
                    .setDescription(t(guildId, 'remove_guild_balance.error_insufficient_desc', cantidad.toLocaleString(), guildBalance.balance.toLocaleString()))
                    .setColor('#e74c3c')
                    .setTimestamp();
                await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
                return;
            }

            guildBalance.balance -= cantidad;
            saveGuildBalance(guildId, guildBalance);

            const embed = new EmbedBuilder()
                .setTitle(t(guildId, 'remove_guild_balance.success_title'))
                .setDescription(t(guildId, 'remove_guild_balance.success_desc', cantidad.toLocaleString()))
                .addFields(
                    { name: t(guildId, 'remove_guild_balance.field_prev'), value: t(guildId, 'remove_guild_balance.prev_value', oldBalance.toLocaleString()), inline: true },
                    { name: t(guildId, 'remove_guild_balance.field_curr'), value: t(guildId, 'remove_guild_balance.curr_value', guildBalance.balance.toLocaleString()), inline: true }
                )
                .setColor('#27ae60')
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            console.error('Error en remove-guild-balance:', error);
            const errorEmbed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription(t(interaction.guildId, 'common.errors.generic_db'))
                .setColor('#e74c3c')
                .setTimestamp();
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};
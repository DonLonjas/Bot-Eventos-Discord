const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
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

module.exports = {
    data: new SlashCommandBuilder()
        .setName('guild-balance')
        .setDescription('Muestra el balance actual de la guild'),

    async execute(interaction) {
        try {
            const guildId = interaction.guildId;
            const guildBalance = loadGuildBalance(guildId);

            const embed = new EmbedBuilder()
                .setTitle(t(guildId, 'guild_balance.title'))
                .setDescription(t(guildId, 'guild_balance.description'))
                .addFields({ name: t(guildId, 'guild_balance.field_balance'), value: t(guildId, 'guild_balance.balance_value', guildBalance.balance.toLocaleString()), inline: false })
                .setColor('#3498db')
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            console.error('Error en guild-balance:', error);
            const errorEmbed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription(t(interaction.guildId, 'common.errors.generic_db'))
                .setColor('#e74c3c')
                .setTimestamp();
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};
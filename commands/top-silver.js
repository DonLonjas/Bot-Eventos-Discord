const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const database = require('../database.js');
const { t } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('top-silver')
        .setDescription('Muestra el total de Silver pendiente por pagar'),

    async execute(interaction) {
        await interaction.deferReply();
        const guildId = interaction.guildId;
        try {
            const balances = await database.getAllBalances(guildId);
            const totalBalance = await database.getTotalBalance(guildId);
            let description = '';

            for (let i = 0; i < Math.min(balances.length, 10); i++) {
                const balance = balances[i];
                const user = await interaction.client.users.fetch(balance.userId).catch(() => null);
                const username = user ? user.displayName : t(guildId, 'top_silver.unknown_user');
                const balanceFormateado = balance.balance.toLocaleString('es-ES');
                description += t(guildId, 'top_silver.line', i + 1, username, balanceFormateado) + '\n';
            }

            const totalBalanceFormateado = totalBalance.toLocaleString('es-ES');
            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(t(guildId, 'top_silver.title'))
                .setDescription(description || t(guildId, 'top_silver.no_data'))
                .addFields(
                    { name: t(guildId, 'top_silver.field_total'), value: t(guildId, 'top_silver.total_value', totalBalanceFormateado) },
                    { name: t(guildId, 'top_silver.field_users'), value: `${balances.length}` }
                )
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en plata-total:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('Error')
                .setDescription(t(guildId, 'common.errors.generic_db'))
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
            await interaction.editReply({ embeds: [errorEmbed] });
        }
    },
};
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const database = require('../database.js');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removemoney')
        .setDescription('Remueve una cantidad específica de Silver de un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario al que remover la Silver')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('La cantidad de Silver a remover (omitir para dejar el balance en 0)')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply();
        const guildId = interaction.guildId;
        const gConfig = getGuildConfig(guildId);
        const usuarioRoles = interaction.member.roles.cache;
        const isAdmin = !!(interaction.member.permissions && interaction.member.permissions.has(PermissionFlagsBits.Administrator));
        const hasRole = (gConfig && gConfig.allowedRoles.admin) ? gConfig.allowedRoles.admin.some(roleId => usuarioRoles.has(roleId)) : false;

        if (!isAdmin && !hasRole) {
            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🚫 Permiso Denegado')
                .setDescription(t(guildId, 'common.errors.no_permission'))
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
            return await interaction.editReply({ embeds: [embed], ephemeral: true });
        }

        const user = interaction.options.getUser('usuario');
        try {
            const previousBalance = await database.getBalance(user.id, guildId);
            const cantidad = interaction.options.getInteger('cantidad');
            let newBalance;
            let descripcionAccion;

            if (cantidad === null) {
                newBalance = 0;
                descripcionAccion = t(guildId, 'removemoney.success_desc_zero', user.displayName);
            } else {
                newBalance = previousBalance - cantidad;
                if (newBalance < 0) {
                    const embed = new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('🚫 Error')
                        .setDescription(t(guildId, 'removemoney.error_insufficient', previousBalance.toLocaleString()))
                        .setTimestamp()
                        .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
                    return await interaction.editReply({ embeds: [embed], ephemeral: true });
                }
                descripcionAccion = t(guildId, 'removemoney.success_desc_amount', cantidad.toLocaleString(), user.displayName);
            }

            await database.setBalance(user.id, guildId, newBalance);
            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(t(guildId, 'removemoney.success_title'))
                .setDescription(descripcionAccion)
                .addFields(
                    { name: t(guildId, 'removemoney.field_prev'), value: t(guildId, 'removemoney.field_prev_value', previousBalance.toLocaleString()) },
                    { name: t(guildId, 'removemoney.field_curr'), value: t(guildId, 'removemoney.field_curr_value', newBalance.toLocaleString()) }
                )
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en removemoney:', error);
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
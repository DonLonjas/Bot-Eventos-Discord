const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const database = require('../database.js');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('addmoney')
        .setDescription('Agrega Silver a un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario al que agregar plata')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('Cantidad de Silver a agregar')
                .setRequired(true))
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
        const amount = interaction.options.getInteger('cantidad');

        try {
            await database.addBalance(user.id, guildId, amount);
            const newBalance = await database.getBalance(user.id, guildId);
            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(t(guildId, 'addmoney.success_title'))
                .setDescription(t(guildId, 'addmoney.success_desc', amount.toLocaleString(), user.displayName))
                .addFields({ name: t(guildId, 'addmoney.field_balance'), value: t(guildId, 'addmoney.balance_value', newBalance.toLocaleString()) })
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en addmoney:', error);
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
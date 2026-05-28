const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const database = require('../database');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('addmoney-rol')
        .setDescription('Agrega Silver a todos los usuarios con un rol específico')
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('El rol al que se le agregará el balance')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('La cantidad de Silver que se agregará')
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
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });
            return await interaction.editReply({ embeds: [embed], ephemeral: true });
        }

        const rol = interaction.options.getRole('rol');
        const cantidad = interaction.options.getInteger('cantidad');

        try {
            const miembrosConRol = await interaction.guild.members.fetch({ force: true })
                .then(members => members.filter(member => member.roles.cache.has(rol.id)));

            if (miembrosConRol.size === 0) {
                const embed = new EmbedBuilder()
                    .setColor(0xFFFFFF)
                    .setTitle(t(guildId, 'addmoney_rol.no_members_title'))
                    .setDescription(t(guildId, 'addmoney_rol.no_members_desc', rol.name))
                    .setTimestamp()
                    .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
                return await interaction.editReply({ embeds: [embed], ephemeral: true });
            }

            let miembrosActualizados = [];
            for (const miembro of miembrosConRol.values()) {
                await database.addBalance(miembro.id, guildId, cantidad);
                miembrosActualizados.push(miembro.user.displayName);
            }

            const cantidadFormateada = cantidad.toLocaleString('es-ES');
            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(t(guildId, 'addmoney_rol.success_title'))
                .setDescription(t(guildId, 'addmoney_rol.success_desc', cantidadFormateada))
                .addFields({ name: t(guildId, 'addmoney_rol.field_members'), value: miembrosActualizados.join('\n') || 'Ninguno' })
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en plata-rol-agregar:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('Error')
                .setDescription(t(guildId, 'common.errors.generic_db'))
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });
            await interaction.editReply({ embeds: [errorEmbed], ephemeral: true });
        }
    },
};
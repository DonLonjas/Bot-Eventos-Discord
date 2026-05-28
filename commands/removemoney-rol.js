const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const database = require('../database');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removemoney-rol')
        .setDescription('Remueve Silver de todos los usuarios con un rol específico')
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('El rol al que se le removerá el balance')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('La cantidad de Silver que se removerá (omitir para establecer balance en 0)')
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
                    .setTitle(t(guildId, 'removemoney_rol.no_members_title'))
                    .setDescription(t(guildId, 'removemoney_rol.no_members_desc', rol.name))
                    .setTimestamp()
                    .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.displayName) });
                return await interaction.editReply({ embeds: [embed], ephemeral: true });
            }

            let miembrosActualizados = [];
            let miembrosConError = [];

            for (const miembro of miembrosConRol.values()) {
                try {
                    const balanceActual = await database.getBalance(miembro.id, guildId);
                    let nuevoBalance;

                    if (cantidad === null) {
                        nuevoBalance = 0;
                        await database.setBalance(miembro.id, guildId, nuevoBalance);
                        miembrosActualizados.push(t(guildId, 'removemoney_rol.line_zero', miembro.user.displayName, balanceActual.toLocaleString()));
                    } else {
                        if (balanceActual < cantidad) {
                            miembrosConError.push(t(guildId, 'removemoney_rol.insufficient', miembro.user.displayName, balanceActual.toLocaleString()));
                            continue;
                        }
                        nuevoBalance = balanceActual - cantidad;
                        await database.setBalance(miembro.id, guildId, nuevoBalance);
                        miembrosActualizados.push(t(guildId, 'removemoney_rol.line_amount', miembro.user.displayName, balanceActual.toLocaleString(), nuevoBalance.toLocaleString()));
                    }
                } catch (error) {
                    console.error(`Error procesando miembro ${miembro.user.displayName}:`, error);
                    miembrosConError.push(t(guildId, 'removemoney_rol.db_error', miembro.user.displayName));
                }
            }

            let titulo, descripcion;
            if (cantidad === null) {
                titulo = t(guildId, 'removemoney_rol.zero_title');
                descripcion = t(guildId, 'removemoney_rol.zero_desc', rol.name);
            } else {
                const cantidadFormateada = cantidad.toLocaleString('es-ES');
                titulo = t(guildId, 'removemoney_rol.amount_title');
                descripcion = t(guildId, 'removemoney_rol.amount_desc', cantidadFormateada, rol.name);
            }

            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(titulo)
                .setDescription(descripcion)
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });

            if (miembrosActualizados.length > 0) {
                const maxMiembros = 20;
                const miembrosTexto = miembrosActualizados.length > maxMiembros
                    ? miembrosActualizados.slice(0, maxMiembros).join('\n') + `\n${t(guildId, 'removemoney_rol.and_more', miembrosActualizados.length - maxMiembros)}`
                    : miembrosActualizados.join('\n');
                embed.addFields({ name: t(guildId, 'removemoney_rol.field_updated', miembrosActualizados.length), value: miembrosTexto });
            }

            if (miembrosConError.length > 0) {
                const maxErrores = 10;
                const erroresTexto = miembrosConError.length > maxErrores
                    ? miembrosConError.slice(0, maxErrores).join('\n') + `\n${t(guildId, 'removemoney_rol.and_more', miembrosConError.length - maxErrores)}`
                    : miembrosConError.join('\n');
                embed.addFields({ name: t(guildId, 'removemoney_rol.field_errors', miembrosConError.length), value: erroresTexto });
            }

            if (miembrosActualizados.length === 0 && miembrosConError.length === 0) {
                embed.addFields({ name: 'Resultado', value: t(guildId, 'removemoney_rol.no_result') });
            }

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en removemoney-rol:', error);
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
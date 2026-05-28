const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

function getEventChannelsPath(guildId) {
  return path.join(__dirname, '..', 'local', guildId, 'eventChannels.json');
}

function loadMapFromFile(filePath) {
    try {
        if (!fs.existsSync(filePath)) return new Map();
        const data = fs.readFileSync(filePath, 'utf8');
        const obj = JSON.parse(data);
        return new Map(Object.entries(obj));
    } catch (err) {
        console.error('Error cargando', filePath, err);
        return new Map();
    }
}

function saveMapToFile(map, filePath) {
    try {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const obj = Object.fromEntries(map);
        fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), 'utf8');
    } catch (err) {
        console.error('Error guardando', filePath, err);
    }
}

function hasBasicPermission(member) {
  if (!member || !member.roles) return false;
  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const gConfig = getGuildConfig(member.guild.id);
  if (!gConfig) return false;
  return gConfig.allowedRoles.basic.some(roleId => member.roles.cache.has(roleId));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remove-user-from-event')
        .setDescription('Remueve a un usuario del evento del canal (solo canales de evento).')
        .addUserOption(option => option.setName('usuario').setDescription('Usuario a remover').setRequired(true)),

    async execute(interaction) {
        try {
            const guildId = interaction.guildId;
            const eventChannels = loadMapFromFile(getEventChannelsPath(guildId));

            let foundKey = null;
            let eventData = null;
            for (const [key, value] of eventChannels.entries()) {
                if (value && String(value.channelId) === String(interaction.channelId)) {
                    foundKey = key;
                    eventData = value;
                    break;
                }
            }

            if (!foundKey) {
                const errorEmbed = new EmbedBuilder()
                    .setDescription(t(guildId, 'remove_user_from_event.error_not_event'))
                    .setColor('#e74c3c');
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
                return;
            }

            if (!hasBasicPermission(interaction.member)) {
                const errorEmbed = new EmbedBuilder()
                    .setDescription(t(guildId, 'common.errors.no_permission'))
                    .setColor('#e74c3c');
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
                return;
            }

            const targetUser = interaction.options.getUser('usuario');
            if (!targetUser) {
                const errorEmbed = new EmbedBuilder()
                    .setDescription(t(guildId, 'remove_user_from_event.error_invalid_user'))
                    .setColor('#e74c3c');
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
                return;
            }

            const userId = targetUser.id;
            if (!eventData.participants) eventData.participants = [];

            const index = eventData.participants.indexOf(userId);
            if (index === -1) {
                const warnEmbed = new EmbedBuilder()
                    .setDescription(t(guildId, 'remove_user_from_event.warn_not_in', userId))
                    .setColor('#f39c12');
                await interaction.reply({ embeds: [warnEmbed], flags: 64 });
                return;
            }

            eventData.participants.splice(index, 1);
            if (eventData.userPercentages && eventData.userPercentages[userId]) {
                delete eventData.userPercentages[userId];
            }
            eventChannels.set(foundKey, eventData);
            saveMapToFile(eventChannels, getEventChannelsPath(guildId));

            try {
                const client = interaction.client;
                const channel = client.channels.cache.get(eventData.channelId);
                if (channel) {
                    const managementMessage = await channel.messages.fetch(foundKey).catch(() => null);
                    if (managementMessage) {
                        const totalPoints = eventData.participants.reduce((sum, id) => sum + (eventData.userPercentages[id] || 100), 0);
                        let membersText = '';
                        eventData.participants.forEach(id => {
                            const pp = eventData.userPercentages[id] || 100;
                            membersText += `<@${id}> - **${pp.toFixed(1)}%**\n`;
                        });
                        const embed = new EmbedBuilder()
                            .setDescription(`# 💰 Split - ${eventData.eventName}`)
                            .addFields(
                                { name: t(guildId, 'event.split.field_total_name'), value: eventData.totalMoney > 0 ? `${eventData.totalMoney.toLocaleString()} 💰` : t(guildId, 'event.split.total_not_defined'), inline: false },
                                { name: t(guildId, 'event.split.field_members_name'), value: membersText || t(guildId, 'event.split.members_none'), inline: false },
                                { name: t(guildId, 'event.split.field_vendor_name'), value: eventData.vendorId ? `<@${eventData.vendorId}>` : t(guildId, 'event.split.vendor_not_linked'), inline: true },
                                { name: t(guildId, 'event.split.field_vendor_pct_name'), value: `${eventData.vendorPercentage || 0}%`, inline: true },
                                { name: t(guildId, 'event.split.field_guild_pct_name'), value: `${eventData.guildPercentage || 0}%`, inline: true }
                            )
                            .setColor('#f39c12')
                            .setTimestamp();
                        const managementRow = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder().setCustomId('set_money').setLabel(t(guildId, 'event.buttons.set_money')).setStyle(ButtonStyle.Primary).setEmoji('💰'),
                                new ButtonBuilder().setCustomId('set_percentages').setLabel(t(guildId, 'event.buttons.set_percentages')).setStyle(ButtonStyle.Secondary).setEmoji('📊'),
                                new ButtonBuilder().setCustomId('confirm_split').setLabel(t(guildId, 'event.buttons.confirm_split')).setStyle(ButtonStyle.Success).setEmoji('✅')
                            );
                        await managementMessage.edit({ embeds: [embed], components: [managementRow] }).catch(err => console.error('No se pudo editar mensaje de gestión:', err));
                    }
                }
            } catch (err) {
                console.error('Error actualizando mensaje de gestión:', err);
            }

            const successEmbed = new EmbedBuilder()
                .setDescription(t(guildId, 'remove_user_from_event.success_desc', userId))
                .setColor('#27ae60');
            await interaction.reply({ embeds: [successEmbed], flags: 64 });
        } catch (error) {
            console.error('Error en remove-user-from-event:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription(t(interaction.guildId, 'common.errors.generic'))
                .setColor('#e74c3c');
            await interaction.reply({ embeds: [errorEmbed], flags: 64 });
        }
    }
};
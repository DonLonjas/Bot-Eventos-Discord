const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

function getEventChannelsPath(guildId) {
  return path.join(__dirname, '..', 'local', guildId, 'eventChannels.json');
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

function hasAdminPermission(member) {
  if (!member || !member.roles) return false;
  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const gConfig = getGuildConfig(member.guild.id);
  if (!gConfig) return false;
  return gConfig.allowedRoles.admin.some(roleId => member.roles.cache.has(roleId));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('set-user-participation')
        .setDescription('Establece el porcentaje de participación personalizado para un usuario del evento')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario del evento')
                .setRequired(true))
        .addNumberOption(option =>
            option.setName('porcentaje')
                .setDescription('Porcentaje de participación (0-200, default 100)')
                .setRequired(true)
                .setMinValue(0)
                .setMaxValue(200)),

    async execute(interaction) {
        try {
            const guildId = interaction.guildId;
            if (!hasAdminPermission(interaction.member)) {
                return await interaction.reply({ content: t(guildId, 'common.errors.no_permission'), flags: 64 });
            }

            const eventChannels = loadMapFromFile(getEventChannelsPath(guildId));
            const channelId = interaction.channelId;
            let eventData = null;
            let eventMessageId = null;

            for (const [messageId, data] of eventChannels.entries()) {
                if (data.channelId === channelId) {
                    eventData = data;
                    eventMessageId = messageId;
                    break;
                }
            }

            if (!eventData) {
                const debugEvents = Array.from(eventChannels.values()).map(e => `${e.eventName} (${e.channelId})`).join(', ') || 'Ninguno';
                return await interaction.reply({
                    content: `${t(guildId, 'set_user_participation.error_not_event')}\n\n${t(guildId, 'set_user_participation.debug_channel', channelId)}\n${t(guildId, 'set_user_participation.debug_events', debugEvents)}`,
                    flags: 64
                });
            }

            const targetUser = interaction.options.getUser('usuario');
            const percentage = interaction.options.getNumber('porcentaje');

            if (!eventData.participants.includes(targetUser.id)) {
                const participantsList = eventData.participants.map(id => `<@${id}>`).join('\n');
                return await interaction.reply({
                    content: `${t(guildId, 'set_user_participation.error_not_participant', targetUser.id)}\n\n${t(guildId, 'set_user_participation.debug_participants', participantsList)}`,
                    flags: 64
                });
            }

            if (!eventData.userPercentages) {
                eventData.userPercentages = {};
                eventData.participants.forEach(uid => { eventData.userPercentages[uid] = 100; });
            }

            eventData.userPercentages[targetUser.id] = percentage;
            eventChannels.set(eventMessageId, eventData);
            saveMapToFile(eventChannels, getEventChannelsPath(guildId));

            try {
                const channel = interaction.client.channels.cache.get(eventData.channelId);
                if (channel) {
                    const managementMessage = await channel.messages.fetch(eventMessageId).catch(() => null);
                    if (managementMessage) {
                        const totalPoints = eventData.participants.reduce((sum, uid) => sum + (eventData.userPercentages[uid] || 100), 0);
                        let membersText = '';
                        eventData.participants.forEach(id => {
                            const pp = eventData.userPercentages[id] || 100;
                            membersText += `<@${id}> - **${pp.toFixed(1)}%**\n`;
                        });
                        const updatedEmbed = new EmbedBuilder()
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
                        await managementMessage.edit({ embeds: [updatedEmbed], components: [managementRow] });
                    }
                }
            } catch (err) {
                console.error('Error actualizando embed de gestión:', err);
            }

            const embed = new EmbedBuilder()
                .setTitle(t(guildId, 'set_user_participation.success_title'))
                .setDescription(t(guildId, 'set_user_participation.success_desc', targetUser.id))
                .addFields(
                    { name: t(guildId, 'set_user_participation.field_user'), value: `<@${targetUser.id}>`, inline: true },
                    { name: t(guildId, 'set_user_participation.field_percentage'), value: t(guildId, 'set_user_participation.percentage_value', percentage), inline: true }
                )
                .setColor('#27ae60')
                .setTimestamp();
            await interaction.reply({ embeds: [embed], flags: 64 });
        } catch (error) {
            console.error('Error ejecutando comando set-user-participation:', error);
            await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), flags: 64 });
        }
    }
};
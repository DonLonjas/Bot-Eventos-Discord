const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelType, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config.json');
const { t, getGuildConfig } = require('../configs/lang/index.js');
const database = require('../database.js');

const localBase = path.join(__dirname, '..', 'local');

function getActiveEventsPath(guildId) {
  const dir = path.join(localBase, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'activeEvents.json');
}

function getEventChannelsPath(guildId) {
  const dir = path.join(localBase, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'eventChannels.json');
}

function getGuildBalancePath(guildId) {
  const dir = path.join(localBase, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'guildBalance.json');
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

function loadGuildBalance(guildId) {
  const p = getGuildBalancePath(guildId);
  try {
    if (!fs.existsSync(p)) return { balance: 0 };
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    console.error('Error cargando balance de guild:', err);
    return { balance: 0 };
  }
}

function saveGuildBalance(guildId, balanceData) {
  try {
    fs.writeFileSync(getGuildBalancePath(guildId), JSON.stringify(balanceData, null, 2), 'utf8');
  } catch (err) {
    console.error('Error guardando balance de guild:', err);
  }
}

function addGuildBalance(guildId, amount) {
  const balanceData = loadGuildBalance(guildId);
  balanceData.balance += amount;
  saveGuildBalance(guildId, balanceData);
  return balanceData.balance;
}

function hasBasicPermission(member) {
  if (!member || !member.roles) return false;
  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const gConfig = getGuildConfig(member.guild.id);
  if (!gConfig) return false;
  return gConfig.allowedRoles.basic.some(roleId => member.roles.cache.has(roleId));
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
    .setName('event')
    .setDescription('Comando deshabilitado, usar el botón de crear evento en el menú principal.'),

  async execute(interaction) {
    try {
      const guildId = interaction.guildId;
      if (!hasBasicPermission(interaction.member)) {
        return await interaction.reply({ content: t(guildId, 'common.errors.no_permission'), flags: 64 });
      }

      const descripcion = interaction.options.getString('descripcion');
      const embed = new EmbedBuilder()
        .setDescription(t(guildId, 'event.create.embed_title', descripcion))
        .addFields(
          { name: t(guildId, 'event.create.field_creator_name'), value: t(guildId, 'event.create.field_creator_value', interaction.user.id), inline: true },
          { name: t(guildId, 'event.create.field_participants_name'), value: t(guildId, 'event.create.field_participants_empty'), inline: false }
        )
        .setColor('#bcdb34')
        .setTimestamp()
        .setFooter({ text: t(guildId, 'event.create.footer') });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder().setCustomId('event_join').setLabel(t(guildId, 'event.buttons.join')).setStyle(ButtonStyle.Success).setEmoji('✅'),
          new ButtonBuilder().setCustomId('event_leave').setLabel(t(guildId, 'event.buttons.leave')).setStyle(ButtonStyle.Secondary).setEmoji('❌'),
          new ButtonBuilder().setCustomId('event_close').setLabel(t(guildId, 'event.buttons.close')).setStyle(ButtonStyle.Danger).setEmoji('🔒')
        );

      const response = await interaction.reply({ embeds: [embed], components: [row] }).then(() => interaction.fetchReply());

      const freshActiveEvents = loadMapFromFile(getActiveEventsPath(guildId));
      freshActiveEvents.set(response.id, {
        description: descripcion, participants: [], createdBy: interaction.user.id,
        channelId: interaction.channelId, guildId: guildId
      });
      saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));
    } catch (error) {
      console.error('Error ejecutando comando evento:', error);
      await interaction.reply({ content: 'Ocurrió un error al crear el evento.', flags: 64 });
    }
  },

  async handleButton(interaction) {
    try {
      const guildId = interaction.guildId;
      const freshActiveEvents = loadMapFromFile(getActiveEventsPath(guildId));
      const eventId = interaction.message.id;
      let event = freshActiveEvents.get(eventId);

      if (!event) {
        const embed = interaction.message.embeds[0];
        if (!embed) {
          return await interaction.reply({ content: t(guildId, 'event.errors.recover_failed'), flags: 64 });
        }
        freshActiveEvents.set(interaction.message.id, {
          description: embed.description, participants: [], createdBy: null,
          channelId: interaction.channelId, guildId: guildId
        });
        saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));
        event = freshActiveEvents.get(eventId);
      }

      const userId = interaction.user.id;

      if (interaction.customId === 'event_join') {
        if (!event.participants.includes(userId)) {
          event.participants.push(userId);
          await this.updateEventEmbed(interaction, event, guildId);
          saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));
          await interaction.reply({ content: t(guildId, 'event.responses.joined'), flags: 64 });
        } else {
          await interaction.reply({ content: t(guildId, 'event.responses.already_joined'), flags: 64 });
        }
      } else if (interaction.customId === 'event_leave') {
        const index = event.participants.indexOf(userId);
        if (index > -1) {
          event.participants.splice(index, 1);
          await this.updateEventEmbed(interaction, event, guildId);
          saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));
          await interaction.reply({ content: t(guildId, 'event.responses.left'), flags: 64 });
        } else {
          await interaction.reply({ content: t(guildId, 'event.responses.not_joined'), flags: 64 });
        }
      } else if (interaction.customId === 'event_close') {
        if (!hasBasicPermission(interaction.member)) {
          return await interaction.reply({ content: t(guildId, 'common.errors.no_permission'), flags: 64 });
        }
        if (userId !== event.createdBy) {
          return await interaction.reply({ content: t(guildId, 'event.errors.only_creator'), flags: 64 });
        }
        if (event.participants.length === 0) {
          return await interaction.reply({ content: t(guildId, 'event.errors.no_participants'), flags: 64 });
        }

        await interaction.deferReply({ ephemeral: true });
        const eventName = event.description || 'evento';
        const guild = interaction.guild;
        let category = guild.channels.cache.find(
          ch => ch.name && ch.name.toLowerCase() === 'eventos' && ch.type === ChannelType.GuildCategory
        );
        if (!category) {
          category = await guild.channels.create({
            name: 'Eventos', type: ChannelType.GuildCategory,
            permissionOverwrites: [{ id: guild.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }]
          });
        }
        const now = new Date();
        const currentDate = now.toISOString().split('T')[0] + '-' + now.toTimeString().split(' ')[0].replace(/:/g, '-');
        let baseChannelName = `${eventName.toLowerCase().replace(/\s+/g, '-')}-${currentDate}`;
        let channelName = baseChannelName;
        let counter = 2;
        while (guild.channels.cache.some(c => c && c.name === channelName)) {
          channelName = `${baseChannelName}${counter}`;
          counter++;
        }
        const eventChannel = await guild.channels.create({
          name: channelName, type: ChannelType.GuildText, parent: category.id,
          topic: `Canal del evento: ${event.description}`
        });

        const totalPoints = event.participants.length * 100;
        const membersText = event.participants.map(id => `<@${id}> - **100.0%**`).join('\n');

        const eventEmbed = new EmbedBuilder()
          .setDescription(t(guildId, 'event.split.embed_title', eventName))
          .addFields(
            { name: t(guildId, 'event.split.field_total_name'), value: t(guildId, 'event.split.total_not_defined'), inline: false },
            { name: t(guildId, 'event.split.field_members_name'), value: membersText || t(guildId, 'event.split.members_none'), inline: false },
            { name: t(guildId, 'event.split.field_vendor_name'), value: t(guildId, 'event.split.vendor_not_linked'), inline: true },
            { name: t(guildId, 'event.split.field_vendor_pct_name'), value: '0%', inline: true },
            { name: t(guildId, 'event.split.field_guild_pct_name'), value: '0%', inline: true }
          )
          .setColor('#f39c12')
          .setTimestamp();

        const managementRow = new ActionRowBuilder()
          .addComponents(
            new ButtonBuilder().setCustomId('set_money').setLabel(t(guildId, 'event.buttons.set_money')).setStyle(ButtonStyle.Primary).setEmoji('💰'),
            new ButtonBuilder().setCustomId('set_percentages').setLabel(t(guildId, 'event.buttons.set_percentages')).setStyle(ButtonStyle.Secondary).setEmoji('📊'),
            new ButtonBuilder().setCustomId('confirm_split').setLabel(t(guildId, 'event.buttons.confirm_split')).setStyle(ButtonStyle.Success).setEmoji('✅')
          );

        const managementMessage = await eventChannel.send({ embeds: [eventEmbed], components: [managementRow] });

        const userPercentages = {};
        event.participants.forEach(uid => { userPercentages[uid] = 100; });

        const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
        freshEventChannels.set(managementMessage.id, {
          eventName: eventName, participants: [...event.participants],
          userPercentages: userPercentages, totalMoney: 0, vendorId: null,
          vendorPercentage: 0, guildPercentage: 0, memberPercentage: 100,
          createdBy: event.createdBy, channelId: eventChannel.id, guildId: guildId
        });
        saveMapToFile(freshEventChannels, getEventChannelsPath(guildId));

        freshActiveEvents.delete(eventId);
        saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));
        try { await interaction.message.delete(); } catch (err) { console.error('No se pudo eliminar mensaje original:', err); }
        await interaction.editReply({ content: t(guildId, 'event.responses.closed', `${eventChannel}`), flags: 64 });
      }
    } catch (error) {
      console.error('Error manejando botón de evento:', error);
      try {
        const guildId = interaction.guildId;
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: t(guildId, 'common.errors.generic'), ephemeral: true });
        } else if (interaction.deferred) {
          await interaction.editReply({ content: t(guildId, 'common.errors.generic') });
        }
      } catch (replyError) {
        console.error('Error enviando respuesta de error:', replyError);
      }
    }
  },

  async handleModal(interaction) {
    try {
      const guildId = interaction.guildId;
      if (!interaction.customId.startsWith('event_name_modal_')) return;
      await interaction.deferReply({ ephemeral: true });

      const freshActiveEvents = loadMapFromFile(getActiveEventsPath(guildId));
      const eventId = interaction.customId.replace('event_name_modal_', '');
      const event = freshActiveEvents.get(eventId);
      const eventName = interaction.fields.getTextInputValue('event_name_input');

      if (!event) {
        return await interaction.editReply({ content: t(guildId, 'event.errors.event_active_not_found') });
      }

      const guild = interaction.guild;
      let category = guild.channels.cache.find(
        ch => ch.name.toLowerCase() === 'eventos' && ch.type === ChannelType.GuildCategory
      );
      if (!category) {
        category = await guild.channels.create({
          name: 'Eventos', type: ChannelType.GuildCategory,
          permissionOverwrites: [{ id: guild.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }]
        });
      }
      const now = new Date();
      const currentDate = now.toISOString().split('T')[0] + '-' + now.toTimeString().split(' ')[0].replace(/:/g, '-');
      const channelName = `${eventName.toLowerCase().replace(/\s+/g, '-')}-${currentDate}`;

      const eventChannel = await guild.channels.create({
        name: channelName, type: ChannelType.GuildText, parent: category.id,
        topic: `Canal del evento: ${event.description}`
      });

      const membersText = event.participants.map(id => `<@${id}> - **100.0%**`).join('\n');

      const eventEmbed = new EmbedBuilder()
        .setDescription(t(guildId, 'event.split.embed_title', eventName))
        .addFields(
          { name: t(guildId, 'event.split.field_total_name'), value: t(guildId, 'event.split.total_not_defined'), inline: false },
          { name: t(guildId, 'event.split.field_members_name'), value: membersText || t(guildId, 'event.split.members_none'), inline: false },
          { name: t(guildId, 'event.split.field_vendor_name'), value: t(guildId, 'event.split.vendor_not_linked'), inline: true },
          { name: t(guildId, 'event.split.field_vendor_pct_name'), value: '0%', inline: true },
          { name: t(guildId, 'event.split.field_guild_pct_name'), value: '0%', inline: true }
        )
        .setColor('#f39c12')
        .setTimestamp();

      const managementRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder().setCustomId('set_money').setLabel(t(guildId, 'event.buttons.set_money')).setStyle(ButtonStyle.Primary).setEmoji('💰'),
          new ButtonBuilder().setCustomId('set_percentages').setLabel(t(guildId, 'event.buttons.set_percentages')).setStyle(ButtonStyle.Secondary).setEmoji('📊'),
          new ButtonBuilder().setCustomId('confirm_split').setLabel(t(guildId, 'event.buttons.confirm_split')).setStyle(ButtonStyle.Success).setEmoji('✅')
        );

      const managementMessage = await eventChannel.send({ embeds: [eventEmbed], components: [managementRow] });

      const userPercentages = {};
      event.participants.forEach(uid => { userPercentages[uid] = 100; });

      const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
      freshEventChannels.set(managementMessage.id, {
        eventName: eventName, participants: [...event.participants],
        userPercentages: userPercentages, totalMoney: 0, vendorId: null,
        vendorPercentage: 0, guildPercentage: 0, memberPercentage: 100,
        createdBy: event.createdBy, channelId: eventChannel.id, guildId: guildId
      });
      saveMapToFile(freshEventChannels, getEventChannelsPath(guildId));

      freshActiveEvents.delete(eventId);
      saveMapToFile(freshActiveEvents, getActiveEventsPath(guildId));

      try { await interaction.message.delete(); } catch (err) { console.error('No se pudo eliminar mensaje original:', err); }
      await interaction.editReply({ content: t(guildId, 'event.responses.modal_closed', `${eventChannel}`) });
    } catch (error) {
      console.error('Error manejando modal de evento:', error);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: t(interaction.guildId, 'event.responses.modal_error'), ephemeral: true });
        } else if (interaction.deferred) {
          await interaction.editReply({ content: t(interaction.guildId, 'event.responses.modal_error') });
        }
      } catch (replyError) {
        console.error('Error enviando respuesta de error:', replyError);
      }
    }
  },

  async handleManagementButton(interaction) {
    try {
      const guildId = interaction.guildId;
      const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
      const messageId = interaction.message.id;
      const eventData = freshEventChannels.get(messageId);

      if (!eventData) {
        return await interaction.reply({ content: t(guildId, 'event.errors.not_found'), flags: 64 });
      }

      if (!hasAdminPermission(interaction.member)) {
        return await interaction.reply({ content: t(guildId, 'common.errors.no_permission'), flags: 64 });
      }

      if (interaction.customId === 'set_money') {
        const modal = new ModalBuilder()
          .setCustomId(`money_modal_${messageId}`)
          .setTitle(t(guildId, 'event.modals.money_title'));
        const moneyInput = new TextInputBuilder()
          .setCustomId('money_input')
          .setLabel(t(guildId, 'event.modals.money_label'))
          .setStyle(TextInputStyle.Short)
          .setPlaceholder(t(guildId, 'event.modals.money_placeholder'))
          .setRequired(true);
        modal.addComponents(new ActionRowBuilder().addComponents(moneyInput));
        await interaction.showModal(modal);
      } else if (interaction.customId === 'set_percentages') {
        const modal = new ModalBuilder()
          .setCustomId(`percentages_modal_${messageId}`)
          .setTitle(t(guildId, 'event.modals.percentages_title'));
        const vendorInput = new TextInputBuilder()
          .setCustomId('vendor_percentage')
          .setLabel(t(guildId, 'event.modals.vendor_label'))
          .setStyle(TextInputStyle.Short)
          .setPlaceholder(t(guildId, 'event.modals.vendor_placeholder'))
          .setRequired(false);
        const guildInput = new TextInputBuilder()
          .setCustomId('guild_percentage')
          .setLabel(t(guildId, 'event.modals.guild_label'))
          .setStyle(TextInputStyle.Short)
          .setPlaceholder(t(guildId, 'event.modals.guild_placeholder'))
          .setRequired(false);
        modal.addComponents(
          new ActionRowBuilder().addComponents(vendorInput),
          new ActionRowBuilder().addComponents(guildInput)
        );
        await interaction.showModal(modal);
      } else if (interaction.customId === 'confirm_split') {
        const freshData = loadMapFromFile(getEventChannelsPath(guildId)).get(messageId);
        if (!freshData) {
          return await interaction.reply({ content: t(guildId, 'event.errors.not_found'), flags: 64 });
        }
        if (freshData.totalMoney === 0) {
          return await interaction.reply({ content: t(guildId, 'event.errors.no_money_defined'), flags: 64 });
        }
        await this.processMoneySplit(interaction, freshData, messageId);
      }
    } catch (error) {
      console.error('Error manejando botón de gestión:', error);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), ephemeral: true });
        }
      } catch (replyError) {
        console.error('Error enviando respuesta de error:', replyError);
      }
    }
  },

  async updateEventEmbed(interaction, event, guildId) {
    const embed = new EmbedBuilder()
      .setDescription(t(guildId, 'event.create.embed_title', event.description))
      .addFields(
        { name: t(guildId, 'event.create.field_creator_name'), value: t(guildId, 'event.create.field_creator_value', event.createdBy), inline: true },
        { name: t(guildId, 'event.create.field_participants_name'), value: event.participants.length > 0 ? event.participants.map(id => `<@${id}>`).join('\n') : t(guildId, 'event.create.field_participants_empty'), inline: false }
      )
      .setColor('#bcdb34')
      .setTimestamp()
      .setFooter({ text: t(guildId, 'event.create.footer') });
    await interaction.message.edit({ embeds: [embed] });
  },

  async handleManagementModal(interaction) {
    try {
      const guildId = interaction.guildId;
      await interaction.deferReply({ ephemeral: true });
      const messageId = interaction.customId.split('_')[2];

      if (interaction.customId.startsWith('money_modal_')) {
        const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
        const freshEventData = freshEventChannels.get(messageId);
        if (!freshEventData) {
          return await interaction.editReply({ content: t(guildId, 'event.errors.not_found') });
        }
        if (!hasAdminPermission(interaction.member)) {
          return await interaction.editReply({ content: t(guildId, 'common.errors.no_permission') });
        }

        const moneyAmount = parseInt(interaction.fields.getTextInputValue('money_input'));
        if (isNaN(moneyAmount) || moneyAmount <= 0) {
          return await interaction.editReply({ content: t(guildId, 'event.errors.invalid_money') });
        }
        freshEventData.totalMoney = moneyAmount;
        freshEventChannels.set(messageId, freshEventData);
        saveMapToFile(freshEventChannels, getEventChannelsPath(guildId));
        await this.updateManagementEmbed(interaction, freshEventData, messageId, guildId);
        await interaction.editReply({ content: t(guildId, 'event.split.money_set', moneyAmount.toLocaleString()) });
      } else if (interaction.customId.startsWith('percentages_modal_')) {
        const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
        const freshEventData = freshEventChannels.get(messageId);
        if (!freshEventData) {
          return await interaction.editReply({ content: t(guildId, 'event.errors.not_found') });
        }
        if (!hasAdminPermission(interaction.member)) {
          return await interaction.editReply({ content: t(guildId, 'common.errors.no_permission') });
        }

        const vPct = interaction.fields.getTextInputValue('vendor_percentage');
        const gPct = interaction.fields.getTextInputValue('guild_percentage');
        const vendorPercentage = vPct.trim() === '' ? 0 : parseFloat(vPct);
        const guildPercentage = gPct.trim() === '' ? 0 : parseFloat(gPct);

        if (isNaN(vendorPercentage) || vendorPercentage < 0 || isNaN(guildPercentage) || guildPercentage < 0) {
          return await interaction.editReply({ content: t(guildId, 'event.errors.invalid_percentages') });
        }
        const totalPct = vendorPercentage + guildPercentage;
        if (totalPct > 100) {
          return await interaction.editReply({ content: t(guildId, 'event.errors.pct_sum_exceed', vendorPercentage, guildPercentage, totalPct) });
        }
        freshEventData.vendorPercentage = vendorPercentage;
        freshEventData.guildPercentage = guildPercentage;
        freshEventData.memberPercentage = 100 - vendorPercentage - guildPercentage;
        freshEventChannels.set(messageId, freshEventData);
        saveMapToFile(freshEventChannels, getEventChannelsPath(guildId));
        await this.updateManagementEmbed(interaction, freshEventData, messageId, guildId);
        await interaction.editReply({ content: t(guildId, 'event.split.pct_set', vendorPercentage, guildPercentage, freshEventData.memberPercentage.toFixed(1)) });
      }
    } catch (error) {
      console.error('Error manejando modal de gestión:', error);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), ephemeral: true });
        } else if (interaction.deferred) {
          await interaction.editReply({ content: t(interaction.guildId, 'common.errors.generic') });
        }
      } catch (replyError) {
        console.error('Error enviando respuesta de error:', replyError);
      }
    }
  },

  async updateManagementEmbed(interaction, eventData, messageId, guildId) {
    const freshEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
    const freshEventData = freshEventChannels.get(messageId) || eventData;

    if (!freshEventData.userPercentages) {
      freshEventData.userPercentages = {};
      freshEventData.participants.forEach(uid => { freshEventData.userPercentages[uid] = 100; });
      freshEventChannels.set(messageId, freshEventData);
      saveMapToFile(freshEventChannels, getEventChannelsPath(guildId));
    }

    const totalParticipationPoints = freshEventData.participants.reduce((sum, uid) => sum + (freshEventData.userPercentages[uid] || 100), 0);
    let membersText = '';
    freshEventData.participants.forEach(id => {
      const pp = freshEventData.userPercentages[id] || 100;
      membersText += `<@${id}> - **${pp.toFixed(1)}%**\n`;
    });

    const embed = new EmbedBuilder()
      .setDescription(t(guildId, 'event.split.embed_title', freshEventData.eventName))
      .addFields(
        { name: t(guildId, 'event.split.field_total_name'), value: freshEventData.totalMoney > 0 ? `${freshEventData.totalMoney.toLocaleString()} 💰` : t(guildId, 'event.split.total_not_defined'), inline: false },
        { name: t(guildId, 'event.split.field_members_name'), value: membersText || t(guildId, 'event.split.members_none'), inline: false },
        { name: t(guildId, 'event.split.field_vendor_name'), value: freshEventData.vendorId ? `<@${freshEventData.vendorId}>` : t(guildId, 'event.split.vendor_not_linked'), inline: true },
        { name: t(guildId, 'event.split.field_vendor_pct_name'), value: `${freshEventData.vendorPercentage || 0}%`, inline: true },
        { name: t(guildId, 'event.split.field_guild_pct_name'), value: `${freshEventData.guildPercentage || 0}%`, inline: true }
      )
      .setColor('#f39c12')
      .setTimestamp();

    const managementRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder().setCustomId('set_money').setLabel(t(guildId, 'event.buttons.set_money')).setStyle(ButtonStyle.Primary).setEmoji('💰'),
        new ButtonBuilder().setCustomId('set_percentages').setLabel(t(guildId, 'event.buttons.set_percentages')).setStyle(ButtonStyle.Secondary).setEmoji('📊'),
        new ButtonBuilder().setCustomId('confirm_split').setLabel(t(guildId, 'event.buttons.confirm_split')).setStyle(ButtonStyle.Success).setEmoji('✅')
      );

    await interaction.message.edit({ embeds: [embed], components: [managementRow] });
  },

  async processMoneySplit(interaction, eventData, messageId) {
    try {
      const guildId = interaction.guildId;
      const currentEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
      const freshEventData = currentEventChannels.get(messageId) || eventData;

      if (!freshEventData.userPercentages) {
        freshEventData.userPercentages = {};
        freshEventData.participants.forEach(uid => { freshEventData.userPercentages[uid] = 100; });
        currentEventChannels.set(messageId, freshEventData);
        saveMapToFile(currentEventChannels, getEventChannelsPath(guildId));
      }
      if (freshEventData.guildPercentage === undefined) freshEventData.guildPercentage = 0;

      const vendorAmount = Math.floor(freshEventData.totalMoney * ((freshEventData.vendorPercentage || 0) / 100));
      const guildAmount = Math.floor(freshEventData.totalMoney * ((freshEventData.guildPercentage || 0) / 100));
      const memberTotalAmount = freshEventData.totalMoney - vendorAmount - guildAmount;

      const totalParticipationPoints = freshEventData.participants.reduce((sum, uid) => sum + (freshEventData.userPercentages[uid] || 100), 0);

      const memberResults = [];
      const errors = [];
      let totalDistributedToMembers = 0;

      for (const participantId of freshEventData.participants) {
        try {
          const pp = freshEventData.userPercentages[participantId] || 100;
          const userProportion = totalParticipationPoints > 0 ? pp / totalParticipationPoints : 0;
          const memberAmount = Math.floor(memberTotalAmount * userProportion);
          totalDistributedToMembers += memberAmount;

          await database.addBalance(participantId, guildId, memberAmount);
          memberResults.push({ userId: participantId, amount: memberAmount, success: true, participation: pp, proportion: userProportion * 100 });
        } catch (error) {
          console.error(`Error agregando dinero a ${participantId}:`, error);
          errors.push({ userId: participantId, error: error.message || 'Error desconocido' });
          memberResults.push({ userId: participantId, amount: 0, success: false });
        }
      }

      const residue = memberTotalAmount - totalDistributedToMembers;
      const totalGuildAmount = guildAmount + residue;
      if (totalGuildAmount > 0) {
        addGuildBalance(guildId, totalGuildAmount);
        console.log(`✅ Dinero agregado a la Guild: ${guildAmount} + ${residue} (residuo) = ${totalGuildAmount}`);
      }

      await this.moveChannelToHistory(interaction.guild, freshEventData.channelId);

      const updatedEventChannels = loadMapFromFile(getEventChannelsPath(guildId));
      updatedEventChannels.delete(messageId);
      saveMapToFile(updatedEventChannels, getEventChannelsPath(guildId));

      const resultEmbed = new EmbedBuilder()
        .setTitle(t(guildId, 'event.split.result_title', freshEventData.eventName))
        .setDescription(t(guildId, 'event.split.result_desc', freshEventData.totalMoney.toLocaleString()))
        .setColor('#27ae60')
        .setTimestamp();

      const distributionFields = [];
      if (freshEventData.vendorPercentage > 0 && freshEventData.vendorId) {
        distributionFields.push({
          name: t(guildId, 'event.split.field_vendor_result_name'),
          value: t(guildId, 'event.split.vendor_amount', `<@${freshEventData.vendorId}>`, vendorAmount.toLocaleString(), freshEventData.vendorPercentage),
          inline: true
        });
      }
      if (freshEventData.guildPercentage > 0 || residue > 0) {
        const guildText = residue > 0
          ? t(guildId, 'event.split.guild_amount_residue', totalGuildAmount.toLocaleString(), freshEventData.guildPercentage, residue)
          : t(guildId, 'event.split.guild_amount', guildAmount.toLocaleString(), freshEventData.guildPercentage);
        distributionFields.push({ name: t(guildId, 'event.split.field_guild_result_name'), value: guildText, inline: true });
      }
      if (distributionFields.length > 0) resultEmbed.addFields(...distributionFields);

      const successfulMembers = memberResults.filter(r => r.success);
      if (successfulMembers.length > 0) {
        const membersText = successfulMembers.map(r =>
          t(guildId, 'event.split.member_result_line', r.userId, r.amount.toLocaleString(), r.participation.toFixed(1))
        ).join('\n');
        resultEmbed.addFields({ name: t(guildId, 'event.split.field_added_name'), value: membersText, inline: false });
      }

      if (errors.length > 0) {
        resultEmbed.addFields({
          name: '⚠️ Errores al Agregar Dinero',
          value: errors.map(e => `<@${e.userId}> → Error: ${e.error}`).join('\n'), inline: false
        });
        resultEmbed.setColor('#e67e22');
      }

      await interaction.update({ embeds: [resultEmbed], components: [] });

      const confirmationEmbed = new EmbedBuilder()
        .setTitle(t(guildId, 'event.split.summary_title'))
        .setColor(errors.length === 0 ? '#27ae60' : '#e67e22')
        .setTimestamp();

      const totalDistributed = successfulMembers.reduce((sum, m) => sum + m.amount, 0);
      const guildSummaryStr = (eventData.guildPercentage > 0 || residue > 0)
        ? (residue > 0
          ? t(guildId, 'event.split.guild_summary_residue', totalGuildAmount.toLocaleString(), eventData.guildPercentage, residue)
          : t(guildId, 'event.split.guild_summary_plain', guildAmount.toLocaleString(), eventData.guildPercentage))
        : '';

      confirmationEmbed.setDescription(
        errors.length === 0
          ? t(guildId, 'event.split.summary_success',
              freshEventData.participants.length,
              totalDistributed.toLocaleString(),
              freshEventData.vendorPercentage > 0 ? t(guildId, 'event.split.vendor_summary', vendorAmount.toLocaleString(), freshEventData.vendorPercentage) : '',
              guildSummaryStr)
          : t(guildId, 'event.split.summary_errors',
              successfulMembers.length, freshEventData.participants.length,
              errors.length, freshEventData.participants.length)
      );

      await interaction.followUp({ embeds: [confirmationEmbed], flags: 64 });

      console.log(`📋 Evento "${eventData.eventName}" procesado:`, {
        totalMoney: eventData.totalMoney, participants: eventData.participants.length,
        totalPoints: totalParticipationPoints, vendorAmount, guildAmount,
        memberTotalAmount, successful: successfulMembers.length, errors: errors.length
      });
    } catch (error) {
      console.error('Error procesando división:', error);
      const errorEmbed = new EmbedBuilder()
        .setTitle(t(messageId ? interaction.guildId : '1304251249960681482', 'event.split.error_title'))
        .setDescription(t(messageId ? interaction.guildId : '1304251249960681482', 'event.split.error_desc'))
        .addFields({ name: 'Error', value: error.message || 'Error desconocido', inline: false })
        .setColor('#e74c3c')
        .setTimestamp();
      await interaction.update({ embeds: [errorEmbed], components: [] });
    }
  },

  async moveChannelToHistory(guild, channelId) {
    try {
      const channel = guild.channels.cache.get(channelId);
      if (!channel) return;
      let historyCategory = guild.channels.cache.find(
        ch => ch.name.toLowerCase() === 'historial' && ch.type === ChannelType.GuildCategory
      );
      if (!historyCategory) {
        historyCategory = await guild.channels.create({
          name: 'Historial', type: ChannelType.GuildCategory,
          permissionOverwrites: [{ id: guild.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }]
        });
      }
      await channel.setParent(historyCategory.id);
    } catch (error) {
      console.error('Error moviendo canal al historial:', error);
    }
  }
};
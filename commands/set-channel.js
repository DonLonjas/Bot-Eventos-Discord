const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set-channel')
    .setDescription('Establece un canal de configuración del servidor')
    .addStringOption(option =>
      option.setName('tipo')
        .setDescription('Tipo de canal a configurar')
        .setRequired(true)
        .addChoices(
          { name: 'Reloj UTC', value: 'utc' },
          { name: 'Información de Eventos', value: 'event_info' },
          { name: 'Creación de Eventos', value: 'event_creation' }
        ))
    .addChannelOption(option =>
      option.setName('canal')
        .setDescription('Canal a establecer')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    try {
      const type = interaction.options.getString('tipo');
      const channel = interaction.options.getChannel('canal');
      const guildId = interaction.guildId;
      const configPath = path.join(__dirname, '..', 'configs', `${guildId}.json`);

      let config = getGuildConfig(guildId);
      if (!config) {
        config = { guildId, allowedRoles: { basic: [], admin: [] }, lang: 'es-ESP' };
      }

      const keyMap = { utc: 'utcChannelId', event_info: 'eventInfoChannelId', event_creation: 'eventCreationChannelId' };
      config[keyMap[type]] = channel.id;

      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

      const successKeys = {
        utc: 'set_channel.success_utc',
        event_info: 'set_channel.success_event_info',
        event_creation: 'set_channel.success_event_creation'
      };

      const embed = new EmbedBuilder()
        .setDescription(t(guildId, successKeys[type], `<#${channel.id}>`))
        .setColor('#27ae60')
        .setTimestamp();

      await interaction.reply({ embeds: [embed], flags: 64 });
    } catch (error) {
      console.error('Error en set-channel:', error);
      await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), flags: 64 });
    }
  }
};
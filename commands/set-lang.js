const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, Routes } = require('discord.js');
const { REST } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig, invalidateCache, buildTranslatedData } = require('../configs/lang/index.js');
const config = require('../config.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set-lang')
    .setDescription('Cambia el idioma del bot en este servidor')
    .addStringOption(option =>
      option.setName('idioma')
        .setDescription('Idioma a utilizar')
        .setRequired(true)
        .addChoices(
          { name: '🇪🇸 Español', value: 'es-ESP' },
          { name: '🇺🇸 English', value: 'en-ENG' },
          { name: '🇧🇷 Português', value: 'br-BR' }
        ))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    try {
      const lang = interaction.options.getString('idioma');
      const guildId = interaction.guildId;
      const configPath = path.join(__dirname, '..', 'configs', `${guildId}.json`);

      let guildConfig = getGuildConfig(guildId);
      if (!guildConfig) {
        guildConfig = { guildId, allowedRoles: { basic: [], admin: [] } };
      }

      guildConfig.lang = lang;
      fs.writeFileSync(configPath, JSON.stringify(guildConfig, null, 2));
      invalidateCache(guildId);

      const rest = new REST({ version: '10' }).setToken(config.token);
      const commandDataArray = Array.from(interaction.client.commands.values()).map(cmd => cmd.data);
      const translated = commandDataArray.map(data => buildTranslatedData(data, guildId));
      await rest.put(
        Routes.applicationGuildCommands(interaction.client.user.id, guildId),
        { body: translated }
      );

      const langNames = { 'es-ESP': '🇪🇸 Español', 'en-ENG': '🇺🇸 English', 'br-BR': '🇧🇷 Português' };

      const embed = new EmbedBuilder()
        .setDescription(t(guildId, 'set_lang.success', langNames[lang] || lang))
        .setColor('#27ae60')
        .setTimestamp();

      await interaction.reply({ embeds: [embed], flags: 64 });
    } catch (error) {
      console.error('Error en set-lang:', error);
      await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), flags: 64 });
    }
  }
};
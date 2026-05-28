const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('add-role')
    .setDescription('Agrega un rol permitido para usar el bot')
    .addStringOption(option =>
      option.setName('tipo')
        .setDescription('Tipo de permiso')
        .setRequired(true)
        .addChoices(
          { name: 'Básico', value: 'basic' },
          { name: 'Administrador', value: 'admin' }
        ))
    .addRoleOption(option =>
      option.setName('rol')
        .setDescription('Rol a agregar')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    try {
      const type = interaction.options.getString('tipo');
      const role = interaction.options.getRole('rol');
      const guildId = interaction.guildId;
      const configPath = path.join(__dirname, '..', 'configs', `${guildId}.json`);

      let config = getGuildConfig(guildId);
      if (!config) {
        config = { guildId, allowedRoles: { basic: [], admin: [] }, lang: 'es-ESP' };
      }

      if (config.allowedRoles[type].includes(role.id)) {
        const embed = new EmbedBuilder()
          .setDescription(t(guildId, 'add_role.error_already', type))
          .setColor('#f39c12')
          .setTimestamp();
        return await interaction.reply({ embeds: [embed], flags: 64 });
      }

      config.allowedRoles[type].push(role.id);
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

      const successKey = type === 'basic' ? 'add_role.success_basic' : 'add_role.success_admin';
      const embed = new EmbedBuilder()
        .setDescription(t(guildId, successKey, role.id))
        .setColor('#27ae60')
        .setTimestamp();

      await interaction.reply({ embeds: [embed], flags: 64 });
    } catch (error) {
      console.error('Error en add-role:', error);
      await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), flags: 64 });
    }
  }
};
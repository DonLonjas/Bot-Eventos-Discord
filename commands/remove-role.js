const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove-role')
    .setDescription('Quita un rol permitido del bot')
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
        .setDescription('Rol a quitar')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    try {
      const type = interaction.options.getString('tipo');
      const role = interaction.options.getRole('rol');
      const guildId = interaction.guildId;
      const configPath = path.join(__dirname, '..', 'configs', `${guildId}.json`);

      const config = getGuildConfig(guildId);
      if (!config || !config.allowedRoles[type].includes(role.id)) {
        const embed = new EmbedBuilder()
          .setDescription(t(guildId, 'remove_role.error_not_found', type))
          .setColor('#f39c12')
          .setTimestamp();
        return await interaction.reply({ embeds: [embed], flags: 64 });
      }

      config.allowedRoles[type] = config.allowedRoles[type].filter(id => id !== role.id);
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

      const successKey = type === 'basic' ? 'remove_role.success_basic' : 'remove_role.success_admin';
      const embed = new EmbedBuilder()
        .setDescription(t(guildId, successKey, role.id))
        .setColor('#27ae60')
        .setTimestamp();

      await interaction.reply({ embeds: [embed], flags: 64 });
    } catch (error) {
      console.error('Error en remove-role:', error);
      await interaction.reply({ content: t(interaction.guildId, 'common.errors.generic'), flags: 64 });
    }
  }
};
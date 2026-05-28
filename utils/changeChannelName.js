const fs = require('fs');
const path = require('path');
const { t, getGuildConfig } = require('../configs/lang/index.js');

async function changeChannelName(client) {
  const configsDir = path.join(__dirname, '..', 'configs');
  if (!fs.existsSync(configsDir)) return;

  const configFiles = fs.readdirSync(configsDir).filter(f => f.endsWith('.json') && f !== 'lang');

  for (const configFile of configFiles) {
    try {
      const guildConfig = JSON.parse(fs.readFileSync(path.join(configsDir, configFile), 'utf8'));
      const guildId = guildConfig.guildId;
      const utcChannelId = guildConfig.utcChannelId;

      if (!utcChannelId) {
        console.log(t(guildId, 'change_channel_name.no_channel', guildId));
        continue;
      }

      const channel = await client.channels.fetch(utcChannelId);
      if (channel && channel.isTextBased()) {
        const utcNow = new Date();
        const utcHours = utcNow.getUTCHours().toString().padStart(2, '0');
        const utcMinutes = utcNow.getUTCMinutes().toString().padStart(2, '0');
        const newName = `🕛 ${utcHours}:${utcMinutes}`;
        await channel.setName(newName);
        console.log(t(guildId, 'change_channel_name.renamed', newName));
      } else {
        console.log(t(guildId, 'change_channel_name.not_found', utcChannelId));
      }
    } catch (error) {
      console.error(`Error al actualizar nombre de canal para ${configFile}:`, error.message);
    }
  }
}

function startChannelNameUpdate(client) {
  setInterval(() => changeChannelName(client), 5 * 60 * 1000);
}

module.exports = { startChannelNameUpdate };
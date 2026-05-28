const fs = require('fs');
const path = require('path');

const cache = new Map();

function getGuildConfig(guildId) {
  const configPath = path.join(__dirname, '..', `${guildId}.json`);
  if (!fs.existsSync(configPath)) return null;
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

function t(guildId, key, ...args) {
  const config = getGuildConfig(guildId);
  if (!config) return key;
  const langCode = config.lang || 'es-ESP';

  if (!cache.has(langCode)) {
    const langPath = path.join(__dirname, `${langCode}.json`);
    if (!fs.existsSync(langPath)) return key;
    cache.set(langCode, JSON.parse(fs.readFileSync(langPath, 'utf8')));
  }

  const dict = cache.get(langCode);
  let str = key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), dict);

  if (str === undefined) return `⚠️${key}`;

  args.forEach((arg, i) => {
    str = str.replace(new RegExp(`\\{${i}\\}`, 'g'), arg);
  });

  return str;
}

function invalidateCache(guildId) {
  const config = getGuildConfig(guildId);
  if (config && config.lang) {
    cache.delete(config.lang);
  }
}

function getCommandTranslations(guildId) {
  const config = getGuildConfig(guildId);
  if (!config) return null;
  const langCode = config.lang || 'es-ESP';
  if (!cache.has(langCode)) {
    const langPath = path.join(__dirname, `${langCode}.json`);
    if (!fs.existsSync(langPath)) return null;
    cache.set(langCode, JSON.parse(fs.readFileSync(langPath, 'utf8')));
  }
  const dict = cache.get(langCode);
  return dict && dict.commands ? dict.commands : null;
}

function buildTranslatedData(commandData, guildId) {
  const cmdTrans = getCommandTranslations(guildId);
  if (!cmdTrans || !cmdTrans[commandData.name]) return commandData;

  const tCmd = cmdTrans[commandData.name];
  const clone = JSON.parse(JSON.stringify(commandData));

  if (tCmd.name) clone.name = tCmd.name;
  if (tCmd.description) clone.description = tCmd.description;

  if (tCmd.options && clone.options) {
    for (const opt of clone.options) {
      const optTrans = tCmd.options[opt.name];
      if (!optTrans) continue;
      if (optTrans.description) opt.description = optTrans.description;
      if (optTrans.choices && opt.choices) {
        for (const choice of opt.choices) {
          const choiceTrans = optTrans.choices[choice.value];
          if (choiceTrans) choice.name = choiceTrans;
        }
      }
    }
  }

  return clone;
}

function resolveOriginalName(guildId, translatedName) {
  const cmdTrans = getCommandTranslations(guildId);
  if (!cmdTrans) return translatedName;
  for (const [original, trans] of Object.entries(cmdTrans)) {
    if (trans.name === translatedName) return original;
  }
  return translatedName;
}

module.exports = { t, getGuildConfig, invalidateCache, buildTranslatedData, resolveOriginalName };
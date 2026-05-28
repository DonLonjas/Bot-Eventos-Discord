const {
    Client,
    GatewayIntentBits,
    Collection,
    REST,
    Routes,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const config = require('./config.json');
const { token } = config;
const fs = require('fs');
const path = require('path');
const { t, getGuildConfig, invalidateCache, buildTranslatedData, resolveOriginalName } = require('./configs/lang/index.js');
const { startChannelNameUpdate } = require('./utils/changeChannelName.js');
const database = require('./database.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    try {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        if ('data' in command && 'execute' in command) {
            client.commands.set(command.data.name, command);
            console.log(t('1304251249960681482', 'index.cmd_loaded', command.data.name));
        } else {
            console.log(`⚠️ El comando en ${file} no tiene las propiedades requeridas 'data' y 'execute'`);
        }
    } catch (error) {
        console.error(`❌ Error al cargar el comando ${file}:`, error);
    }
}

const rest = new REST({ version: '10' }).setToken(token);

async function safeInteractionReply(interaction, content, isUpdate = false) {
    try {
        const interactionAge = Date.now() - interaction.createdTimestamp;
        const maxAge = 15 * 60 * 1000;
        if (interactionAge > maxAge) {
            console.log('Interacción expirada, enviando mensaje normal al canal');
            const userMention = `<@${interaction.user.id}>`;
            const contentWithUser = typeof content === 'string'
                ? `${userMention} ${content}`
                : { ...content, content: `${userMention} ${content.content || ''}` };
            await interaction.channel.send(contentWithUser);
            return true;
        }
        if (interaction.replied) {
            await interaction.followUp(content);
        } else if (interaction.deferred) {
            await interaction.editReply(content);
        } else {
            if (isUpdate && interaction.isButton()) {
                await interaction.update(content);
            } else {
                await interaction.reply(content);
            }
        }
        return true;
    } catch (error) {
        if (error.code === 10062) {
            console.log('Interacción expirada (10062), enviando mensaje normal al canal');
            try {
                const userMention = `<@${interaction.user.id}>`;
                const contentWithUser = typeof content === 'string'
                    ? `${userMention} ${content}`
                    : { ...content, content: `${userMention} ${content.content || ''}` };
                await interaction.channel.send(contentWithUser);
                return true;
            } catch (channelError) {
                console.error('Error enviando mensaje al canal:', channelError);
                return false;
            }
        }
        console.error('Error en respuesta segura:', error);
        return false;
    }
}

async function createEventInfoEmbed(channel, guildId) {
    try {
        const messages = await channel.messages.fetch({ limit: 50 });
        const botMessage = messages.find(msg =>
            msg.author.id === client.user.id &&
            msg.embeds.length > 0 &&
            msg.embeds[0].title &&
            msg.embeds[0].title.includes(t(guildId, 'system.info_embed.title').substring(0, 20))
        );
        if (botMessage) {
            console.log(t(guildId, 'index.info_embed_exists'));
            return;
        }

        const embed = new EmbedBuilder()
            .setTitle(t(guildId, 'system.info_embed.title'))
            .setDescription(t(guildId, 'system.info_embed.description'))
            .addFields(
                { name: t(guildId, 'system.info_embed.field_participation_name'), value: t(guildId, 'system.info_embed.field_participation_value'), inline: true },
                { name: t(guildId, 'system.info_embed.field_money_name'), value: t(guildId, 'system.info_embed.field_money_value'), inline: true },
                { name: t(guildId, 'system.info_embed.field_perms_name'), value: t(guildId, 'system.info_embed.field_perms_value'), inline: false }
            )
            .setColor('#76d100')
            .setTimestamp()
            .setFooter({ text: t(guildId, 'system.info_embed.footer'), iconURL: client.user.displayAvatarURL() });

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('create_event_button')
                    .setLabel(t(guildId, 'system.info_embed.button_label'))
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji('📅')
            );

        await channel.send({ embeds: [embed], components: [row] });
        console.log(t(guildId, 'index.info_embed_created'));
    } catch (error) {
        console.error(t(guildId, 'index.info_embed_error', error.message));
    }
}

async function cleanupOldEventMessages() {
    try {
        const configsDir = path.join(__dirname, 'configs');
        const configFiles = fs.readdirSync(configsDir).filter(f => f.endsWith('.json') && f !== 'lang');
        for (const configFile of configFiles) {
            const guildConfig = JSON.parse(fs.readFileSync(path.join(configsDir, configFile), 'utf8'));
            const guildId = guildConfig.guildId;
            if (guildConfig.eventCreationChannelId) {
                const eventChannel = client.channels.cache.get(guildConfig.eventCreationChannelId);
                if (!eventChannel) continue;
                const messages = await eventChannel.messages.fetch({ limit: 50 });
                const oldMessages = messages.filter(msg => Date.now() - msg.createdTimestamp > (72 * 60 * 60 * 1000));
                console.log(t(guildId, 'system.cleanup.completed', messages.size, oldMessages.size));
            }
        }
    } catch (error) {
        console.error('Error limpiando mensajes antiguos:', error);
    }
}

client.on('interactionCreate', async interaction => {
    try {
        const guildId = interaction.guildId;

        if (interaction.isButton() && interaction.customId === 'create_event_button') {
            try {
                if (interaction.replied || interaction.deferred) return;
                const gConfig = getGuildConfig(guildId);

                if (!gConfig || !gConfig.eventCreationChannelId) {
                    return await interaction.reply({
                        content: t(guildId, 'index.not_configured'),
                        ephemeral: true
                    });
                }

                const modal = new ModalBuilder()
                    .setCustomId('create_event_modal')
                    .setTitle(t(guildId, 'event.modals.create_title'));

                const descriptionInput = new TextInputBuilder()
                    .setCustomId('event_description')
                    .setLabel(t(guildId, 'event.modals.create_label'))
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder(t(guildId, 'event.modals.create_placeholder'))
                    .setRequired(true)
                    .setMaxLength(500);

                modal.addComponents(new ActionRowBuilder().addComponents(descriptionInput));
                await interaction.showModal(modal);
            } catch (error) {
                if (error.code === 10062) {
                    await interaction.channel.send({
                        content: t(guildId, 'common.expired_use_command', `<@${interaction.user.id}>`)
                    });
                } else {
                    throw error;
                }
            }
            return;
        }

        if (interaction.isModalSubmit() && interaction.customId === 'create_event_modal') {
            const description = interaction.fields.getTextInputValue('event_description');
            const gConfig = getGuildConfig(guildId);

            if (!gConfig || !gConfig.eventCreationChannelId) {
                await safeInteractionReply(interaction, { content: t(guildId, 'index.not_configured_modal'), ephemeral: true });
                return;
            }

            const eventChannel = client.channels.cache.get(gConfig.eventCreationChannelId);
            if (!eventChannel) {
                await safeInteractionReply(interaction, { content: t(guildId, 'common.no_channel'), ephemeral: true });
                return;
            }

            const eventCommand = client.commands.get('event');
            if (!eventCommand) {
                await safeInteractionReply(interaction, { content: t(guildId, 'common.no_command'), ephemeral: true });
                return;
            }

            try {
                let originalReplySent = false;
                let eventMessage = null;

                const mockInteraction = new Proxy(interaction, {
                    get(target, prop) {
                        if (prop === 'channel') return eventChannel;
                        if (prop === 'channelId') return gConfig.eventCreationChannelId;
                        if (prop === 'isCommand') return () => true;
                        if (prop === 'commandName') return 'event';
                        if (prop === 'options') {
                            return {
                                getString: (name) => {
                                    if (name === 'descripcion') return description;
                                    return null;
                                }
                            };
                        }
                        if (prop === 'reply') {
                            return async (options) => {
                                if (!originalReplySent) {
                                    await safeInteractionReply(target, {
                                        content: t(guildId, 'common.event_created_btn'),
                                        ephemeral: true
                                    });
                                    originalReplySent = true;
                                }
                                eventMessage = await eventChannel.send(options);
                                return eventMessage;
                            };
                        }
                        if (prop === 'followUp') {
                            return async (options) => {
                                return await eventChannel.send(options);
                            };
                        }
                        if (prop === 'fetchReply') {
                            return async () => {
                                return eventMessage || await eventChannel.messages.fetch({ limit: 1 }).then(msgs => msgs.first());
                            };
                        }
                        if (prop === 'editReply') {
                            return async (options) => {
                                if (eventMessage) return await eventMessage.edit(options);
                                return eventMessage;
                            };
                        }
                        if (prop === 'replied') return false;
                        if (prop === 'deferred') return false;
                        return target[prop];
                    }
                });

                await eventCommand.execute(mockInteraction);
            } catch (error) {
                console.error('Error creando evento desde botón:', error);
                await safeInteractionReply(interaction, { content: t(guildId, 'common.event_create_error'), ephemeral: true });
            }
            return;
        }

        if (interaction.isCommand()) {
            const originalName = resolveOriginalName(interaction.guildId, interaction.commandName);
            const command = client.commands.get(originalName);
            if (command) {
                await command.execute(interaction);
            }
        } else if (interaction.isAutocomplete()) {
            const originalName = resolveOriginalName(interaction.guildId, interaction.commandName);
            const command = client.commands.get(originalName);
            if (command && command.autocomplete) {
                await command.autocomplete(interaction);
            }
        } else if (interaction.isModalSubmit()) {
            if (interaction.customId !== 'create_event_modal') {
                if (interaction.customId.startsWith('event_name_modal_') ||
                    interaction.customId.startsWith('money_modal_') ||
                    interaction.customId.startsWith('vendor_modal_') ||
                    interaction.customId.startsWith('percentages_modal_')) {
                    const eventCommand = client.commands.get('event');
                    if (eventCommand) {
                        if (interaction.customId.startsWith('event_name_modal_')) {
                            await eventCommand.handleModal(interaction);
                        } else {
                            await eventCommand.handleManagementModal(interaction);
                        }
                    }
                }
            }
        } else if (interaction.isButton()) {
            if (interaction.customId !== 'create_event_button') {
                if (interaction.replied || interaction.deferred) return;

                if (interaction.customId === 'participate') {
                    const sweepstakesCommand = client.commands.get('sorteo');
                    if (sweepstakesCommand && sweepstakesCommand.handleButton) {
                        await sweepstakesCommand.handleButton(interaction);
                    }
                } else if (interaction.customId.startsWith('event_') ||
                    ['set_money', 'set_percentages', 'confirm_split'].includes(interaction.customId)) {
                    const eventoCommand = client.commands.get('event');
                    if (eventoCommand) {
                        if (interaction.customId.startsWith('event_')) {
                            await eventoCommand.handleButton(interaction);
                        } else {
                            await eventoCommand.handleManagementButton(interaction);
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error en el manejo de interacciones:', error);
        if (error.code === 10062) {
            try {
                await interaction.channel.send({
                    content: t(interaction.guildId, 'common.errors.interaction_expired', `<@${interaction.user.id}>`)
                });
            } catch (channelError) {
                console.error('No se pudo enviar mensaje al canal:', channelError);
            }
        } else {
            await safeInteractionReply(interaction, { content: t(interaction.guildId, 'common.errors.generic'), ephemeral: true });
        }
    }
});

client.once('ready', async () => {
    console.log(t('1304251249960681482', 'index.bot_connected', client.user.tag));
    console.log(t('1304251249960681482', 'index.interactions_permanent'));

    startChannelNameUpdate(client);

    try {
        console.log(t('1304251249960681482', 'index.registering_commands'));

        const commandDataArray = Array.from(client.commands.values()).map(cmd => cmd.data);
        const configsDir = path.join(__dirname, 'configs');
        if (!fs.existsSync(configsDir)) fs.mkdirSync(configsDir, { recursive: true });

        for (const [guildId, guild] of client.guilds.cache) {
            try {
                let guildConfig = getGuildConfig(guildId);
                if (!guildConfig) {
                    guildConfig = { guildId, allowedRoles: { basic: [], admin: [] }, lang: 'es-ESP' };
                    fs.writeFileSync(path.join(configsDir, `${guildId}.json`), JSON.stringify(guildConfig, null, 2));
                    console.log(t('1304251249960681482', 'index.guild_config_created', guild.name, guildId));
                }
                await database.createGuildTable(guildId);

                const translated = commandDataArray.map(data => buildTranslatedData(data, guildId));
                await rest.put(
                    Routes.applicationGuildCommands(client.user.id, guildId),
                    { body: translated }
                );

                if (guildConfig.eventInfoChannelId) {
                    const channel = client.channels.cache.get(guildConfig.eventInfoChannelId);
                    if (channel) {
                        await createEventInfoEmbed(channel, guildId);
                    } else {
                        console.warn(t('1304251249960681482', 'index.channel_not_found', guildConfig.eventInfoChannelId, guildId));
                    }
                }
            } catch (err) {
                console.error('Error procesando guild:', guildId, err);
            }
        }
        console.log(t('1304251249960681482', 'index.commands_registered'));
    } catch (error) {
        console.error(t('1304251249960681482', 'index.register_error'), error);
    }

    setInterval(cleanupOldEventMessages, 6 * 60 * 60 * 1000);
    setTimeout(cleanupOldEventMessages, 30000);
});

client.on('guildCreate', async (guild) => {
    const configPath = path.join(__dirname, 'configs', `${guild.id}.json`);
    if (!fs.existsSync(configPath)) {
        const defaultConfig = {
            guildId: guild.id,
            allowedRoles: { basic: [], admin: [] },
            lang: 'es-ESP'
        };
        const dir = path.dirname(configPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2));
        console.log(t('1304251249960681482', 'index.guild_config_created', guild.name, guild.id));
    }
    await database.createGuildTable(guild.id);

    const commandDataArray = Array.from(client.commands.values()).map(cmd => cmd.data);
    const translated = commandDataArray.map(data => buildTranslatedData(data, guild.id));
    try {
        await rest.put(
            Routes.applicationGuildCommands(client.user.id, guild.id),
            { body: translated }
        );
        console.log(`📝 Comandos registrados para guild: ${guild.name} (${guild.id})`);
    } catch (err) {
        console.error(`Error registrando comandos para guild ${guild.id}:`, err);
    }
});

client.on('guildDelete', async (guild) => {
    const configPath = path.join(__dirname, 'configs', `${guild.id}.json`);
    if (fs.existsSync(configPath)) {
        fs.unlinkSync(configPath);
        console.log(t('1304251249960681482', 'index.guild_config_deleted', guild.name || guild.id, guild.id));
    }
    await database.dropGuildTable(guild.id);
});

process.on('unhandledRejection', error => {
    if (error.code !== 10062) {
        console.error('Error no manejado:', error);
    }
});

process.on('uncaughtException', error => {
    console.error('Excepción no capturada:', error);
});

client.login(token).catch(error => {
    console.error('Error al iniciar sesión:', error);
});
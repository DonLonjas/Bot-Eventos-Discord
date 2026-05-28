const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const database = require('../database.js');
const { t } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('bal')
        .setDescription('Muestra la Silver de un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que ver la Silver')
                .setRequired(false)),

    async execute(interaction) {
        try {
            await interaction.deferReply().catch(console.error);
            const guildId = interaction.guildId;
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('Timeout: La operación tardó demasiado')), 5000);
            });
            const user = interaction.options.getUser('usuario') || interaction.user;
            const balance = await Promise.race([
                database.getBalance(user.id, guildId),
                timeoutPromise
            ]);

            if (typeof balance !== 'number' || isNaN(balance)) {
                throw new Error('Balance inválido recibido de la base de datos');
            }

            const embed = new EmbedBuilder()
                .setColor(0xFFFFFF)
                .setTitle(t(guildId, 'bal.title'))
                .setDescription(t(guildId, 'bal.description', user.toString()))
                .addFields({ name: t(guildId, 'bal.field_balance'), value: t(guildId, 'bal.balance_value', balance.toLocaleString()) })
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });

            const avatarURL = user.avatarURL({ dynamic: true });
            if (avatarURL) embed.setThumbnail(avatarURL);

            await interaction.editReply({ embeds: [embed] }).catch(console.error);
        } catch (error) {
            console.error('Error en comando bal:', error);
            const guildId = interaction.guildId;
            const errorMessage = error.message === 'Timeout: La operación tardó demasiado'
                ? t(guildId, 'common.errors.db_timeout')
                : t(guildId, 'common.errors.generic_db');

            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Error')
                .setDescription(errorMessage)
                .setTimestamp()
                .setFooter({ text: t(guildId, 'common.embeds.footer_by', interaction.user.tag) });

            try {
                await interaction.editReply({ embeds: [errorEmbed] });
            } catch (replyError) {
                console.error('Error al enviar mensaje de error:', replyError);
                await interaction.channel.send({
                    content: `${interaction.user.toString()}, ${errorMessage}`,
                    embeds: [errorEmbed]
                }).catch(console.error);
            }
        }
    },
};
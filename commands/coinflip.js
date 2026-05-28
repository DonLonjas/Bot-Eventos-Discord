const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { t } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('coinflip')
        .setDescription('Lanza una moneda entre dos jugadores')
        .addStringOption(option =>
            option.setName('jugador_cara')
                .setDescription('Jugador que elige cara')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('jugador_sello')
                .setDescription('Jugador que elige sello')
                .setRequired(true)),

    async execute(interaction) {
        const guildId = interaction.guildId;
        const jugadorCara = interaction.options.getString('jugador_cara');
        const jugadorSello = interaction.options.getString('jugador_sello');

        const embed = new EmbedBuilder()
            .setTitle(t(guildId, 'coinflip.embed_title_rolling'))
            .setColor(0xFFFFFF)
            .setDescription(t(guildId, 'coinflip.rolling_desc'))
            .addFields(
                { name: t(guildId, 'coinflip.field_cara'), value: jugadorCara, inline: true },
                { name: t(guildId, 'coinflip.field_sello'), value: jugadorSello, inline: true }
            )
            .setTimestamp();

        const message = await interaction.reply({ embeds: [embed], fetchReply: true });

        const frames = ['🌕', '🌓', '🌑', '🌗'];
        let currentFrame = 0;

        const animation = setInterval(async () => {
            embed.setDescription(t(guildId, 'coinflip.animation_frame', frames[currentFrame]));
            await message.edit({ embeds: [embed] });
            currentFrame = (currentFrame + 1) % frames.length;
        }, 500);

        setTimeout(async () => {
            clearInterval(animation);

            const resultado = Math.random() < 0.5 ? 'cara' : 'sello';
            const ganador = resultado === 'cara' ? jugadorCara : jugadorSello;
            const emoji = resultado === 'cara' ? '🌝' : '🌚';
            const resultText = resultado === 'cara' ? t(guildId, 'coinflip.result_cara') : t(guildId, 'coinflip.result_sello');

            const resultEmbed = new EmbedBuilder()
                .setTitle(t(guildId, 'coinflip.embed_title_result', emoji, emoji))
                .setColor(0xFFFFFF)
                .setDescription(t(guildId, 'coinflip.result_desc', resultText.toUpperCase(), ganador))
                .addFields(
                    { name: t(guildId, 'coinflip.field_cara'), value: jugadorCara, inline: true },
                    { name: t(guildId, 'coinflip.field_sello'), value: jugadorSello, inline: true }
                )
                .setTimestamp();

            await message.edit({ embeds: [resultEmbed] });
        }, 3000);
    },
};
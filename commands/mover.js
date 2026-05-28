const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { t } = require('../configs/lang/index.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mover')
        .setDescription('Mueve todos los usuarios de un canal de voz a otro')
        .addChannelOption(option =>
            option.setName('desde')
                .setDescription('Canal de voz desde donde mover los usuarios')
                .setRequired(true)
                .addChannelTypes(ChannelType.GuildVoice))
        .addChannelOption(option =>
            option.setName('hasta')
                .setDescription('Canal de voz hacia donde mover los usuarios')
                .setRequired(true)
                .addChannelTypes(ChannelType.GuildVoice))
        .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers),

    async execute(interaction) {
        const guildId = interaction.guildId;
        try {
            const fromChannel = interaction.options.getChannel('desde');
            const toChannel = interaction.options.getChannel('hasta');

            if (fromChannel.type !== ChannelType.GuildVoice || toChannel.type !== ChannelType.GuildVoice) {
                return await interaction.reply({ content: t(guildId, 'mover.error_not_voice'), ephemeral: true });
            }

            if (fromChannel.id === toChannel.id) {
                return await interaction.reply({ content: t(guildId, 'mover.error_same_channel'), ephemeral: true });
            }

            const botMember = interaction.guild.members.cache.get(interaction.client.user.id);
            if (!fromChannel.permissionsFor(botMember).has(PermissionFlagsBits.ViewChannel)) {
                return await interaction.reply({ content: t(guildId, 'mover.error_no_view', fromChannel.name), ephemeral: true });
            }
            if (!toChannel.permissionsFor(botMember).has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.MoveMembers])) {
                return await interaction.reply({ content: t(guildId, 'mover.error_no_move', toChannel.name), ephemeral: true });
            }

            const membersInChannel = fromChannel.members;
            if (membersInChannel.size === 0) {
                return await interaction.reply({ content: t(guildId, 'mover.no_users', fromChannel.name), ephemeral: true });
            }

            await interaction.reply({ content: t(guildId, 'mover.moving', membersInChannel.size, fromChannel.name, toChannel.name), ephemeral: false });

            let movedCount = 0;
            let failedCount = 0;
            const failedUsers = [];

            for (const [memberId, member] of membersInChannel) {
                try {
                    await member.voice.setChannel(toChannel);
                    movedCount++;
                } catch (error) {
                    failedCount++;
                    failedUsers.push(member.displayName);
                    console.error(`Error moviendo a ${member.displayName}:`, error);
                }
            }

            let resultMessage = `${t(guildId, 'mover.result_title')}\n`;
            resultMessage += `${t(guildId, 'mover.result_stats', movedCount, membersInChannel.size)}\n`;
            resultMessage += `${t(guildId, 'mover.result_from', fromChannel.name)}\n`;
            resultMessage += `${t(guildId, 'mover.result_to', toChannel.name)}`;

            if (failedCount > 0) {
                const failureLines = failedUsers.map(name => t(guildId, 'mover.failure_line', name)).join('\n');
                resultMessage += t(guildId, 'mover.result_failures', failedCount, failureLines);
            }

            await interaction.editReply({ content: resultMessage });
        } catch (error) {
            console.error('Error en comando mover:', error);
            const errorMsg = t(guildId, 'mover.error_generic');
            if (interaction.replied || interaction.deferred) {
                await interaction.editReply({ content: errorMsg });
            } else {
                await interaction.reply({ content: errorMsg, ephemeral: true });
            }
        }
    }
};
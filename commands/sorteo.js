const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { t } = require('../configs/lang/index.js');

function convertToSeconds(value, unit) {
    switch (unit) {
        case 'segundos': return value;
        case 'minutos': return value * 60;
        case 'horas': return value * 3600;
        case 'dias': return value * 86400;
        default: throw new Error('Unidad de tiempo no válida');
    }
}

class SweepstakesManager {
    constructor() {
        this.activeSweepstakes = new Map();
    }

    async createSweepstake(interaction) {
        const guildId = interaction.guildId;
        const prize = interaction.options.getString('premio');
        const winners = interaction.options.getInteger('ganadores');
        const durationValue = interaction.options.getInteger('duracion');
        const durationUnit = interaction.options.getString('unidad');
        const role = interaction.options.getRole('rol');
        const duration = convertToSeconds(durationValue, durationUnit);
        const endTime = Math.floor((Date.now() + duration * 1000) / 1000);

        const sweepstakeEmbed = this.createSweepstakeEmbed(guildId, prize, winners, endTime, role, 0, durationValue, durationUnit);
        const row = this.createParticipateButton(guildId);

        try {
            const sweepstakeMessage = await interaction.reply({
                embeds: [sweepstakeEmbed], components: [row], fetchReply: true
            });

            const sweepstakeInfo = {
                messageId: sweepstakeMessage.id, channelId: sweepstakeMessage.channelId,
                prize, winners, roleId: role?.id, participants: new Set(),
                endTime: Date.now() + (duration * 1000), message: sweepstakeMessage,
                durationValue, durationUnit, guildId
            };

            this.activeSweepstakes.set(sweepstakeMessage.id, sweepstakeInfo);
            setTimeout(() => this.endSweepstake(sweepstakeMessage, sweepstakeInfo), duration * 1000);
        } catch (error) {
            console.error('Error al crear el sorteo:', error);
            this.handleError(interaction, t(guildId, 'common.errors.generic'));
        }
    }

    async handleParticipation(interaction) {
        try {
            if (!interaction.isButton()) return;
            if (interaction.customId !== 'participate') return;

            const sweepstake = this.activeSweepstakes.get(interaction.message.id);
            if (!sweepstake) {
                return await interaction.reply({ content: t(interaction.guildId, 'sorteo.ended'), ephemeral: true });
            }

            if (sweepstake.participants.has(interaction.user.id)) {
                return await interaction.reply({ content: t(interaction.guildId, 'sorteo.already_participating'), ephemeral: true });
            }

            if (sweepstake.roleId) {
                const member = await interaction.member.fetch();
                if (!member.roles.cache.has(sweepstake.roleId)) {
                    return await interaction.reply({ content: t(interaction.guildId, 'sorteo.no_role'), ephemeral: true });
                }
            }

            sweepstake.participants.add(interaction.user.id);
            const roleForEmbed = sweepstake.roleId ? { id: sweepstake.roleId } : null;
            const updatedEmbed = this.createSweepstakeEmbed(
                sweepstake.guildId, sweepstake.prize, sweepstake.winners,
                Math.floor(sweepstake.endTime / 1000), roleForEmbed,
                sweepstake.participants.size, sweepstake.durationValue, sweepstake.durationUnit
            );
            await interaction.message.edit({ embeds: [updatedEmbed] });
            await interaction.reply({ content: t(interaction.guildId, 'sorteo.registered'), ephemeral: true });
        } catch (error) {
            console.error('Error en handleParticipation:', error);
            await this.handleError(interaction, t(interaction.guildId, 'common.errors.generic'));
        }
    }

    async endSweepstake(message, sweepstakeInfo) {
        try {
            const { participants, winners, prize, guildId } = sweepstakeInfo;
            const participantsArray = Array.from(participants);

            if (participantsArray.length === 0) {
                await this.handleNoParticipants(message, guildId);
                return;
            }

            const selectedWinners = this.selectWinners(participantsArray, winners);
            await this.announceWinners(message, prize, selectedWinners, guildId);
        } catch (error) {
            console.error('Error al finalizar el sorteo:', error);
        } finally {
            this.activeSweepstakes.delete(message.id);
        }
    }

    createSweepstakeEmbed(guildId, prize, winners, endTime, role, participantCount, durationValue, durationUnit) {
        const roleText = role ? t(guildId, 'sorteo.role_required', role.id) : '';
        return new EmbedBuilder()
            .setTitle(t(guildId, 'sorteo.embed_title'))
            .setDescription(t(guildId, 'sorteo.embed_desc', prize, winners, endTime, durationValue, durationUnit, roleText, participantCount))
            .setColor('#FFFFFF')
            .setTimestamp();
    }

    createParticipateButton(guildId) {
        const button = new ButtonBuilder()
            .setCustomId('participate')
            .setLabel(t(guildId, 'sorteo.button_label'))
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🎉');
        return new ActionRowBuilder().addComponents(button);
    }

    selectWinners(participants, winnerCount) {
        const winners = [];
        const participantsCopy = [...participants];
        const actualWinnerCount = Math.min(winnerCount, participantsCopy.length);
        for (let i = 0; i < actualWinnerCount; i++) {
            const winnerIndex = Math.floor(Math.random() * participantsCopy.length);
            winners.push(participantsCopy.splice(winnerIndex, 1)[0]);
        }
        return winners;
    }

    async handleNoParticipants(message, guildId) {
        const embed = new EmbedBuilder()
            .setTitle(t(guildId, 'sorteo.finished_title'))
            .setDescription(t(guildId, 'sorteo.finished_no_participants'))
            .setColor('#FFFFFF');
        await message.edit({ embeds: [embed], components: [] });
    }

    async announceWinners(message, prize, winners, guildId) {
        const winnerEmbed = new EmbedBuilder()
            .setTitle(t(guildId, 'sorteo.finished_title_winners'))
            .setDescription(t(guildId, 'sorteo.finished_desc', prize, winners.map(id => `<@${id}>`).join('\n')))
            .setColor('#FFFFFF')
            .setTimestamp();
        await message.edit({ embeds: [winnerEmbed], components: [] });
        await message.reply(t(guildId, 'sorteo.congratulations', winners.map(id => `<@${id}>`).join(' ')));
    }

    async handleError(interaction, message) {
        try {
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: message, ephemeral: true });
            } else {
                await interaction.followUp({ content: message, ephemeral: true });
            }
        } catch (error) {
            console.error('Error al enviar mensaje de error:', error);
        }
    }
}

const sweepstakesManager = new SweepstakesManager();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sorteo')
        .setDescription('Crear un nuevo sorteo')
        .addStringOption(option =>
            option.setName('premio').setDescription('Premio a sortear').setRequired(true))
        .addIntegerOption(option =>
            option.setName('ganadores').setDescription('Cantidad de ganadores').setRequired(true).setMinValue(1))
        .addIntegerOption(option =>
            option.setName('duracion').setDescription('Cantidad de tiempo').setRequired(true).setMinValue(1))
        .addStringOption(option =>
            option.setName('unidad').setDescription('Unidad de tiempo').setRequired(true)
                .addChoices(
                    { name: 'Segundos', value: 'segundos' },
                    { name: 'Minutos', value: 'minutos' },
                    { name: 'Horas', value: 'horas' },
                    { name: 'Días', value: 'dias' }
                ))
        .addRoleOption(option =>
            option.setName('rol').setDescription('Rol que puede participar (opcional)').setRequired(false)),

    execute(interaction) {
        return sweepstakesManager.createSweepstake(interaction);
    },

    async handleButton(interaction) {
        return sweepstakesManager.handleParticipation(interaction);
    }
};
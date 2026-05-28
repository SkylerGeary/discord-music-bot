const { SlashCommandBuilder } = require('discord.js');
const { joinVoiceChannel } = require('@discordjs/voice');
const { MusicQueue } = require('../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('summon')
    .setDescription('Summon the bot to your voice channel (without playing anything)'),

  async execute(interaction, client) {
    const voiceChannel = interaction.member.voice?.channel;

    if (!voiceChannel) {
      return interaction.reply({ content: '❌ You need to be in a voice channel first!', ephemeral: true });
    }

    const permissions = voiceChannel.permissionsFor(interaction.guild.members.me);
    if (!permissions.has('Connect') || !permissions.has('Speak')) {
      return interaction.reply({ content: '❌ I don\'t have permission to join your voice channel.', ephemeral: true });
    }

    // If already in the same channel
    const existingQueue = client.queues.get(interaction.guildId);
    const botChannel = interaction.guild.members.me?.voice?.channel;
    if (botChannel && botChannel.id === voiceChannel.id) {
      return interaction.reply({ content: `✅ Already in **${voiceChannel.name}**! Use \`/play\` to start the music.`, ephemeral: true });
    }

    // Destroy old queue if in a different channel
    if (existingQueue) {
      existingQueue.destroy();
      client.queues.delete(interaction.guildId);
    }

    const connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: interaction.guildId,
      adapterCreator: interaction.guild.voiceAdapterCreator,
    });

    const queue = new MusicQueue(interaction.guildId, connection, interaction.channel);
    client.queues.set(interaction.guildId, queue);

    // Auto-cleanup on idle destroy
    const originalDestroy = queue.destroy.bind(queue);
    queue.destroy = function (...args) {
      originalDestroy(...args);
      client.queues.delete(interaction.guildId);
    };

    await interaction.reply(`✅ Joined **${voiceChannel.name}**! Use \`/play <song>\` to start the music.`);
  },
};

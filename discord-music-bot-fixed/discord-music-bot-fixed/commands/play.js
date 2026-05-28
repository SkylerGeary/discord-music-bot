const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { joinVoiceChannel } = require('@discordjs/voice');
const { MusicQueue } = require('../utils/musicQueue');
const { resolveTracks } = require('../utils/resolver');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play music from YouTube, Spotify, SoundCloud, or a search query')
    .addStringOption(opt =>
      opt.setName('query')
        .setDescription('Song name, YouTube URL, Spotify link, SoundCloud link, or playlist URL')
        .setRequired(true)
    ),

  async execute(interaction, client) {
    await interaction.deferReply();

    const query = interaction.options.getString('query');
    const member = interaction.member;
    const voiceChannel = member.voice?.channel;

    if (!voiceChannel) {
      return interaction.editReply('❌ You need to be in a voice channel first!');
    }

    const permissions = voiceChannel.permissionsFor(interaction.guild.members.me);
    if (!permissions.has('Connect') || !permissions.has('Speak')) {
      return interaction.editReply('❌ I don\'t have permission to join or speak in your voice channel.');
    }

    await interaction.editReply('🔍 Searching...');

    const tracks = await resolveTracks(query, interaction.user.username);
    if (!tracks || tracks.length === 0) {
      return interaction.editReply('❌ No results found. Try a different search or URL.');
    }

    // Get or create queue
    let queue = client.queues.get(interaction.guildId);

    if (!queue) {
      const connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: interaction.guildId,
        adapterCreator: interaction.guild.voiceAdapterCreator,
      });

      queue = new MusicQueue(interaction.guildId, connection, interaction.channel);
      client.queues.set(interaction.guildId, queue);

      // Clean up from queues map when the queue destroys itself after idle
      const originalDestroy = queue.destroy.bind(queue);
      queue.destroy = function (...args) {
        originalDestroy(...args);
        client.queues.delete(interaction.guildId);
      };
    } else if (queue.connection) {
      // Bot is already in a channel — if user is in a different channel, move there
      const botChannel = interaction.guild.members.me?.voice?.channel;
      if (botChannel && botChannel.id !== voiceChannel.id) {
        // Stay in current channel; just add to queue
      }
    }

    if (tracks.length === 1) {
      const track = tracks[0];
      if (!queue.currentTrack) {
        queue.addTrack(track);
        await queue.next();
        await interaction.editReply({ content: `▶️ Now playing **${track.title}**` });
      } else {
        queue.addTrack(track);
        const embed = new EmbedBuilder()
          .setColor('#5865F2')
          .setDescription(`✅ Added to queue: **[${track.title}](${track.url})**\n⏱ Duration: \`${track.duration}\` | 📡 ${track.source}`)
          .setThumbnail(track.thumbnail);
        await interaction.editReply({ content: '', embeds: [embed] });
      }
    } else {
      for (const t of tracks) queue.addTrack(t);
      if (!queue.currentTrack) await queue.next();
      await interaction.editReply(`✅ Added **${tracks.length} tracks** from **${tracks[0].source}** to the queue.`);
    }
  },
};

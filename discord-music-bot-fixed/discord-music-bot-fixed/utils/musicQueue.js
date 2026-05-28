const {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  StreamType,
} = require('@discordjs/voice');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { exec } = require('yt-dlp-exec');
const { PassThrough } = require('stream');

class MusicQueue {
  constructor(guildId, connection, textChannel) {
    this.guildId = guildId;
    this.connection = connection;
    this.textChannel = textChannel;
    this.tracks = [];
    this.currentTrack = null;
    this.player = createAudioPlayer();
    this.volume = 0.5;
    this.loop = false;
    this.nowPlayingMessage = null;
    this.idleTimeout = null;
    this.emptyChannelTimeout = null; // set by index.js voiceStateUpdate handler

    this.connection.subscribe(this.player);

    this.player.on(AudioPlayerStatus.Idle, () => {
      if (this.loop && this.currentTrack) {
        this.playTrack(this.currentTrack);
      } else {
        this.next();
      }
    });

    this.player.on('error', err => {
      console.error('Player error:', err.message);
      this.next();
    });

    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        this.destroy();
      }
    });
  }

  async playTrack(track) {
    this.currentTrack = track;
    // Cancel any idle/empty-channel timers since we're actively playing
    clearTimeout(this.idleTimeout);
    clearTimeout(this.emptyChannelTimeout);
    this.idleTimeout = null;
    this.emptyChannelTimeout = null;

    try {
      const stream = new PassThrough();

      const ytdlp = exec(track.url, {
        output: '-',
        quiet: true,
        noWarnings: true,
        format: 'bestaudio[ext=webm]/bestaudio/best',
        limitRate: '100M',
      }, { stdio: ['ignore', 'pipe', 'ignore'] });

      ytdlp.stdout.pipe(stream);

      ytdlp.on('error', (err) => {
        console.error('yt-dlp error:', err.message);
        stream.destroy(err);
      });

      const resource = createAudioResource(stream, {
        inputType: StreamType.Arbitrary,
        inlineVolume: true,
      });

      resource.volume?.setVolume(this.volume);
      this.player.play(resource);
      await this.sendNowPlaying();
    } catch (err) {
      console.error('Error playing track:', err.message);
      this.textChannel.send(`❌ Could not play **${track.title}**. Skipping...`);
      this.next();
    }
  }

  async next() {
    if (this.tracks.length === 0) {
      this.currentTrack = null;
      this.textChannel.send('✅ Queue finished! Use `/play` to add more music. I\'ll leave in 5 minutes if no one adds anything.');
      this.idleTimeout = setTimeout(() => {
        this.textChannel.send('👋 No music added — leaving voice channel.').catch(() => {});
        this.destroy();
        // Note: caller must delete from client.queues — done via the destroy event
      }, 5 * 60_000); // 5 minute idle before leaving (was 30s, now more generous)
      return;
    }
    clearTimeout(this.idleTimeout);
    this.idleTimeout = null;
    const next = this.tracks.shift();
    await this.playTrack(next);
  }

  addTrack(track) {
    clearTimeout(this.idleTimeout);
    this.idleTimeout = null;
    this.tracks.push(track);
  }

  skip() { this.player.stop(); }
  pause() { return this.player.pause(); }
  resume() { return this.player.unpause(); }

  setVolume(vol) {
    this.volume = vol / 100;
    try { this.player?.state?.resource?.volume?.setVolume(this.volume); } catch {}
  }

  setLoop(val) { this.loop = val; }

  shuffle() {
    for (let i = this.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }
  }

  destroy() {
    clearTimeout(this.idleTimeout);
    clearTimeout(this.emptyChannelTimeout);
    this.idleTimeout = null;
    this.emptyChannelTimeout = null;
    try { this.player.stop(true); } catch {}
    try { this.connection.destroy(); } catch {}
  }

  getQueueEmbed() {
    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle('🎵 Music Queue')
      .setDescription(
        this.currentTrack
          ? `**Now Playing:** [${this.currentTrack.title}](${this.currentTrack.url}) — \`${this.currentTrack.duration}\``
          : 'Nothing playing right now.'
      );

    if (this.tracks.length > 0) {
      const list = this.tracks.slice(0, 10)
        .map((t, i) => `**${i + 1}.** [${t.title}](${t.url}) — \`${t.duration}\``)
        .join('\n');
      embed.addFields({ name: `Up Next (${this.tracks.length} tracks)`, value: list });
      if (this.tracks.length > 10)
        embed.setFooter({ text: `...and ${this.tracks.length - 10} more tracks` });
    } else {
      embed.addFields({ name: 'Up Next', value: 'Queue is empty' });
    }

    embed.addFields(
      { name: '🔁 Loop', value: this.loop ? 'On' : 'Off', inline: true },
      { name: '🔊 Volume', value: `${Math.round(this.volume * 100)}%`, inline: true }
    );
    return embed;
  }

  async sendNowPlaying() {
    if (!this.currentTrack) return;

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle('🎵 Now Playing')
      .setDescription(`**[${this.currentTrack.title}](${this.currentTrack.url})**`)
      .addFields(
        { name: '⏱ Duration', value: this.currentTrack.duration || 'Unknown', inline: true },
        { name: '👤 Requested by', value: this.currentTrack.requestedBy || 'Unknown', inline: true },
        { name: '📡 Source', value: this.currentTrack.source || 'Unknown', inline: true }
      );

    if (this.currentTrack.thumbnail) embed.setThumbnail(this.currentTrack.thumbnail);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('music_pause').setLabel('⏸ Pause').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_skip').setLabel('⏭ Skip').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_stop').setLabel('⏹ Stop').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('music_queue').setLabel('📋 Queue').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('music_loop').setLabel('🔁 Loop').setStyle(ButtonStyle.Secondary)
    );

    try {
      if (this.nowPlayingMessage) await this.nowPlayingMessage.delete().catch(() => {});
      this.nowPlayingMessage = await this.textChannel.send({ embeds: [embed], components: [row] });
    } catch {}
  }
}

async function handleButton(interaction, client) {
  const queue = client.queues.get(interaction.guildId);
  if (!queue) return interaction.reply({ content: '❌ No music is playing.', ephemeral: true });

  await interaction.deferUpdate();

  switch (interaction.customId) {
    case 'music_pause':
      if (queue.player.state.status === 'playing') {
        queue.pause();
        await interaction.followUp({ content: '⏸ Paused.', ephemeral: true });
      } else {
        queue.resume();
        await interaction.followUp({ content: '▶️ Resumed.', ephemeral: true });
      }
      break;
    case 'music_skip':
      queue.skip();
      await interaction.followUp({ content: '⏭ Skipped.', ephemeral: true });
      break;
    case 'music_stop':
      queue.destroy();
      client.queues.delete(interaction.guildId);
      await interaction.followUp({ content: '⏹ Stopped and left the channel.', ephemeral: true });
      break;
    case 'music_queue':
      await interaction.followUp({ embeds: [queue.getQueueEmbed()], ephemeral: true });
      break;
    case 'music_loop':
      queue.setLoop(!queue.loop);
      await interaction.followUp({ content: `🔁 Loop is now **${queue.loop ? 'ON' : 'OFF'}**.`, ephemeral: true });
      break;
  }
}

module.exports = { MusicQueue, handleButton };

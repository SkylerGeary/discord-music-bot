const { SlashCommandBuilder } = require('discord.js');

// ─── /skip ───────────────────────────────────────────────────────────────────
const skip = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current song'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue || !queue.currentTrack) return interaction.reply({ content: '❌ Nothing is playing.', ephemeral: true });
    queue.skip();
    await interaction.reply('⏭ Skipped!');
  },
};

// ─── /stop ───────────────────────────────────────────────────────────────────
const stop = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop music and leave the voice channel'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue) return interaction.reply({ content: '❌ Not in a voice channel.', ephemeral: true });
    queue.destroy();
    client.queues.delete(interaction.guildId);
    await interaction.reply('⏹ Stopped and left the voice channel.');
  },
};

// ─── /pause ──────────────────────────────────────────────────────────────────
const pause = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause the current song'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue || !queue.currentTrack) return interaction.reply({ content: '❌ Nothing is playing.', ephemeral: true });
    const paused = queue.pause();
    await interaction.reply(paused ? '⏸ Paused.' : '❌ Could not pause (already paused?)');
  },
};

// ─── /resume ─────────────────────────────────────────────────────────────────
const resume = {
  data: new SlashCommandBuilder()
    .setName('resume')
    .setDescription('Resume the paused song'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue) return interaction.reply({ content: '❌ Nothing is playing.', ephemeral: true });
    const resumed = queue.resume();
    await interaction.reply(resumed ? '▶️ Resumed.' : '❌ Could not resume (already playing?)');
  },
};

// ─── /queue ──────────────────────────────────────────────────────────────────
const queue = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Show the current music queue'),
  async execute(interaction, client) {
    const q = client.queues.get(interaction.guildId);
    if (!q || (!q.currentTrack && q.tracks.length === 0)) {
      return interaction.reply({ content: '📭 The queue is empty.', ephemeral: true });
    }
    await interaction.reply({ embeds: [q.getQueueEmbed()] });
  },
};

// ─── /volume ─────────────────────────────────────────────────────────────────
const volume = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set the playback volume (1–100)')
    .addIntegerOption(opt =>
      opt.setName('level').setDescription('Volume level (1-100)').setRequired(true).setMinValue(1).setMaxValue(100)
    ),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue) return interaction.reply({ content: '❌ Nothing is playing.', ephemeral: true });
    const level = interaction.options.getInteger('level');
    queue.setVolume(level);
    await interaction.reply(`🔊 Volume set to **${level}%**`);
  },
};

// ─── /loop ───────────────────────────────────────────────────────────────────
const loop = {
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Toggle looping the current song'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue) return interaction.reply({ content: '❌ Nothing is playing.', ephemeral: true });
    queue.setLoop(!queue.loop);
    await interaction.reply(`🔁 Loop is now **${queue.loop ? 'ON' : 'OFF'}**`);
  },
};

// ─── /shuffle ────────────────────────────────────────────────────────────────
const shuffle = {
  data: new SlashCommandBuilder()
    .setName('shuffle')
    .setDescription('Shuffle the queue'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue || queue.tracks.length < 2) {
      return interaction.reply({ content: '❌ Not enough songs in the queue to shuffle.', ephemeral: true });
    }
    queue.shuffle();
    await interaction.reply('🔀 Queue shuffled!');
  },
};

// ─── /nowplaying ─────────────────────────────────────────────────────────────
const nowplaying = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show what\'s currently playing'),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue || !queue.currentTrack) {
      return interaction.reply({ content: '❌ Nothing is playing right now.', ephemeral: true });
    }
    await queue.sendNowPlaying();
    await interaction.reply({ content: '🎵 Now playing info sent!', ephemeral: true });
  },
};

// ─── /remove ─────────────────────────────────────────────────────────────────
const remove = {
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a song from the queue by its position')
    .addIntegerOption(opt =>
      opt.setName('position').setDescription('Position in the queue (1 = next song)').setRequired(true).setMinValue(1)
    ),
  async execute(interaction, client) {
    const queue = client.queues.get(interaction.guildId);
    if (!queue || queue.tracks.length === 0) {
      return interaction.reply({ content: '❌ The queue is empty.', ephemeral: true });
    }
    const pos = interaction.options.getInteger('position') - 1;
    if (pos >= queue.tracks.length) {
      return interaction.reply({ content: `❌ Position out of range. Queue has ${queue.tracks.length} songs.`, ephemeral: true });
    }
    const removed = queue.tracks.splice(pos, 1)[0];
    await interaction.reply(`🗑️ Removed **${removed.title}** from the queue.`);
  },
};

module.exports = { skip, stop, pause, resume, queue, volume, loop, shuffle, nowplaying, remove };

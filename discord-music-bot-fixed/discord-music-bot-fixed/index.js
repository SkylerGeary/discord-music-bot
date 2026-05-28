const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v10');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();
client.queues = new Map(); // guildId -> MusicQueue

// Load commands
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js') && !f.startsWith('_'));
const commandsData = [];

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (!command?.data || !command?.execute) {
    console.warn(`⚠️  Skipping ${file} — missing data or execute export`);
    continue;
  }
  client.commands.set(command.data.name, command);
  commandsData.push(command.data.toJSON());
}

// Register slash commands
client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  try {
    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: commandsData }
    );
    console.log(`✅ Registered ${commandsData.length} slash commands globally`);
  } catch (err) {
    console.error('Failed to register commands:', err);
  }
});

// Auto-leave when everyone leaves the voice channel
client.on('voiceStateUpdate', (oldState, newState) => {
  const queue = client.queues.get(oldState.guild.id);
  if (!queue) return;

  const botVoiceChannel = oldState.guild.members.me?.voice?.channel;
  if (!botVoiceChannel) return;

  if (oldState.channelId === botVoiceChannel.id || newState.channelId === botVoiceChannel.id) {
    const humans = botVoiceChannel.members.filter(m => !m.user.bot);
    if (humans.size === 0) {
      if (queue.emptyChannelTimeout) return;
      queue.emptyChannelTimeout = setTimeout(() => {
        const stillEmpty = botVoiceChannel.members.filter(m => !m.user.bot).size === 0;
        if (stillEmpty) {
          queue.textChannel.send('👋 Everyone left the voice channel — disconnecting.').catch(() => {});
          queue.destroy();
          client.queues.delete(oldState.guild.id);
        }
      }, 30_000);
    } else {
      clearTimeout(queue.emptyChannelTimeout);
      queue.emptyChannelTimeout = null;
    }
  }
});

// Handle interactions
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand() && !interaction.isButton()) return;

  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction, client);
    } catch (err) {
      console.error(err);
      const msg = { content: '❌ An error occurred while executing that command.', ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(msg);
      } else {
        await interaction.reply(msg);
      }
    }
  }

  if (interaction.isButton()) {
    const { handleButton } = require('./utils/musicQueue');
    await handleButton(interaction, client);
  }
});

client.login(process.env.DISCORD_TOKEN);

# 🎵 Discord Music Bot

A powerful, easy-to-use Discord music bot that supports **YouTube**, **Spotify**, **SoundCloud**, and plain search queries — all with slash commands and interactive buttons.

The bot **starts on demand** — just use `/play` or `/summon` and it will join your voice channel automatically. No need to manually turn it on or off.

---

## ✨ Features

- 🎵 Play music from **YouTube**, **Spotify**, **SoundCloud**, or any search query
- 🤖 **Auto-join** — bot joins your voice channel when you use `/play` or `/summon`
- 👋 **Auto-leave** — bot leaves after 5 minutes of no music, or 30 seconds after everyone leaves the voice channel
- 📋 Full queue management (add, remove, shuffle, view)
- 🔁 Loop current track
- 🔊 Volume control (1–100%)
- ⏸ Pause / Resume
- ⏭ Skip songs
- 🖱️ Interactive **buttons** on the Now Playing embed (no typing needed)
- 🤖 Slash commands — clean and easy to use

---

## 🚀 Setup (Step by Step)

### 1. Prerequisites

- [Node.js 18+](https://nodejs.org) installed
- [FFmpeg](https://ffmpeg.org/download.html) installed and in your PATH
  - **Windows**: Download from ffmpeg.org, add to PATH
  - **Mac**: `brew install ffmpeg`
  - **Linux**: `sudo apt install ffmpeg`
- [yt-dlp](https://github.com/yt-dlp/yt-dlp#installation) installed and in your PATH
  - **Windows**: Download `yt-dlp.exe`, put it in your PATH
  - **Mac**: `brew install yt-dlp`
  - **Linux**: `sudo apt install yt-dlp` or `pip install yt-dlp`

### 2. Create a Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **New Application** → give it a name
3. Go to **Bot** tab → click **Add Bot**
4. Under **Token**, click **Reset Token** and copy it
5. Enable these **Privileged Gateway Intents**:
   - ✅ `SERVER MEMBERS INTENT`
   - ✅ `MESSAGE CONTENT INTENT`
6. Go to **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Connect`, `Speak`, `Send Messages`, `Read Message History`, `View Channels`
7. Copy the generated URL and invite the bot to your server

### 3. Install the Bot

```bash
cd discord-music-bot
npm install
```

### 4. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and fill in your values:

```env
DISCORD_TOKEN=your_discord_bot_token_here

# Optional — for Spotify link support:
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
```

### 5. Run the Bot

```bash
npm start
```

You'll see:
```
✅ Logged in as YourBot#1234
✅ Registered 12 slash commands globally
```

> **Note:** Slash commands may take up to 1 hour to appear globally. For instant registration on one server, see the "Guild Commands" tip below.

---

## 🎮 Commands

| Command | Description |
|---|---|
| `/play <query>` | Play a song or playlist. Accepts YouTube URLs, Spotify links, SoundCloud links, or a search term |
| `/summon` | Join your voice channel without playing anything |
| `/skip` | Skip the current song |
| `/stop` | Stop playback and leave the voice channel |
| `/pause` | Pause the current song |
| `/resume` | Resume a paused song |
| `/queue` | View the current queue |
| `/nowplaying` | Resend the Now Playing embed with buttons |
| `/volume <1-100>` | Set the volume |
| `/loop` | Toggle loop on/off for the current song |
| `/shuffle` | Shuffle the queue |
| `/remove <position>` | Remove a song from the queue by position |

### Interactive Buttons

When a song starts, an embed appears with these buttons:
- **⏸ Pause** — pause/resume toggle
- **⏭ Skip** — skip to next
- **⏹ Stop** — stop and disconnect
- **📋 Queue** — view the queue
- **🔁 Loop** — toggle loop

---

## 🤖 How Auto-Join / Auto-Leave Works

- **Auto-join**: The bot joins your voice channel automatically when you use `/play` or `/summon` — no manual startup needed.
- **Auto-leave (queue empty)**: When the queue runs out, the bot waits 5 minutes then leaves if nothing is added.
- **Auto-leave (empty channel)**: If everyone leaves the voice channel, the bot waits 30 seconds then disconnects.
- **Always on**: Keep the bot process running with PM2 (see below) and it's always ready to respond to `/play`.

---

## 🔗 Supported Sources

| Source | URLs / Examples |
|---|---|
| YouTube | `https://youtube.com/watch?v=...` |
| YouTube Playlist | `https://youtube.com/playlist?list=...` |
| Spotify Track | `https://open.spotify.com/track/...` |
| Spotify Playlist | `https://open.spotify.com/playlist/...` |
| Spotify Album | `https://open.spotify.com/album/...` |
| SoundCloud | `https://soundcloud.com/artist/track` |
| Search | `never gonna give you up` |

> **Note:** Spotify links are resolved to YouTube for streaming (Spotify does not allow direct audio streaming via API).

---

## ⚡ Tips

### Running 24/7 (Recommended)
Use [PM2](https://pm2.keymetrics.io/) so the bot stays on even after you close the terminal:
```bash
npm install -g pm2
pm2 start index.js --name music-bot
pm2 save
pm2 startup   # auto-start on system reboot
```

### Instant slash command registration (one server)
Edit `index.js` and replace:
```js
Routes.applicationCommands(client.user.id)
```
with:
```js
Routes.applicationGuildCommands(client.user.id, 'YOUR_GUILD_ID')
```

---

## 🛠 Troubleshooting

| Issue | Fix |
|---|---|
| `FFmpeg not found` | Install FFmpeg and make sure it's in your PATH |
| `yt-dlp not found` | Install yt-dlp and make sure it's in your PATH |
| `Commands not showing` | Wait up to 1 hour, or use guild commands for instant registration |
| `Cannot find module 'sodium-native'` | Run `npm rebuild sodium-native` |
| `Spotify links not working` | Add `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` to `.env` |
| `Bot joins but no audio` | Check that FFmpeg and yt-dlp are installed; run `ffmpeg -version` and `yt-dlp --version` |
| `Bot doesn't auto-leave` | Make sure you're running the fixed `index.js` with the `voiceStateUpdate` handler |

---

## 📁 File Structure

```
discord-music-bot/
├── index.js              # Bot entry point (with auto-leave logic)
├── commands/
│   ├── play.js           # /play command
│   ├── summon.js         # /summon command (join without playing)
│   ├── skip.js           # /skip command
│   ├── stop.js           # /stop command
│   ├── pause.js          # /pause command
│   ├── resume.js         # /resume command
│   ├── queue.js          # /queue command
│   ├── volume.js         # /volume command
│   ├── loop.js           # /loop command
│   ├── shuffle.js        # /shuffle command
│   ├── nowplaying.js     # /nowplaying command
│   ├── remove.js         # /remove command
│   └── _musicCommands.js # Shared command logic
├── utils/
│   ├── musicQueue.js     # Queue class + button handler
│   └── resolver.js       # URL/search resolver
├── .env.example          # Environment variable template
├── package.json
└── README.md
```

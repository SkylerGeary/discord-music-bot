const playdl = require('play-dl');

/**
 * Resolves a query (URL or search text) into one or more track objects.
 * Supports: YouTube, Spotify, SoundCloud, and generic search.
 */
async function resolveTracks(query, requestedBy) {
  const tracks = [];

  try {
    // Detect URL type
    if (isUrl(query)) {
      const type = playdl.yt_validate(query);

      // YouTube video
      if (type === 'video') {
        const info = await playdl.video_info(query);
        tracks.push(buildYouTubeTrack(info.video_details, requestedBy));
        return tracks;
      }

      // YouTube playlist
      if (type === 'playlist') {
        const playlist = await playdl.playlist_info(query, { incomplete: true });
        const videos = await playlist.all_videos();
        for (const v of videos.slice(0, 50)) { // cap at 50
          tracks.push(buildYouTubeTrack(v, requestedBy));
        }
        return tracks;
      }

      // Spotify track
      if (query.includes('spotify.com/track')) {
        await ensureSpotify();
        const sp = await playdl.spotify(query);
        const search = await playdl.search(`${sp.name} ${sp.artists[0]?.name}`, { source: { youtube: 'video' }, limit: 1 });
        if (search.length > 0) tracks.push(buildYouTubeTrack(search[0], requestedBy, 'Spotify'));
        return tracks;
      }

      // Spotify playlist or album
      if (query.includes('spotify.com/playlist') || query.includes('spotify.com/album')) {
        await ensureSpotify();
        const sp = await playdl.spotify(query);
        const items = sp.fetched_tracks?.get('1') || [];
        for (const item of items.slice(0, 50)) {
          const search = await playdl.search(`${item.name} ${item.artists[0]?.name}`, { source: { youtube: 'video' }, limit: 1 });
          if (search.length > 0) tracks.push(buildYouTubeTrack(search[0], requestedBy, 'Spotify'));
        }
        return tracks;
      }

      // SoundCloud
      if (query.includes('soundcloud.com')) {
        const sc = await playdl.soundcloud(query);
        if (sc.type === 'track') {
          tracks.push({
            title: sc.name,
            url: sc.url,
            duration: formatDuration(sc.durationInMs / 1000),
            thumbnail: sc.thumbnail,
            requestedBy,
            source: 'SoundCloud',
          });
        } else if (sc.type === 'playlist' || sc.type === 'system-playlist') {
          const scTracks = await sc.all_tracks();
          for (const t of scTracks.slice(0, 50)) {
            tracks.push({
              title: t.name,
              url: t.url,
              duration: formatDuration(t.durationInMs / 1000),
              thumbnail: t.thumbnail,
              requestedBy,
              source: 'SoundCloud',
            });
          }
        }
        return tracks;
      }

      // Fallback: treat as generic URL and try play-dl stream
      tracks.push({ title: query, url: query, duration: 'Unknown', requestedBy, source: 'Direct URL' });
      return tracks;
    }

    // Plain text search → YouTube
    const results = await playdl.search(query, { source: { youtube: 'video' }, limit: 1 });
    if (results.length === 0) return [];
    tracks.push(buildYouTubeTrack(results[0], requestedBy));
    return tracks;
  } catch (err) {
    console.error('Resolver error:', err.message);
    return [];
  }
}

function buildYouTubeTrack(video, requestedBy, sourceOverride) {
  return {
    title: video.title || 'Unknown',
    url: video.url,
    duration: video.durationRaw || formatDuration(video.durationInSec || 0),
    thumbnail: video.thumbnails?.[0]?.url || null,
    requestedBy,
    source: sourceOverride || 'YouTube',
  };
}

function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function isUrl(str) {
  try { new URL(str); return true; } catch { return false; }
}

async function ensureSpotify() {
  if (process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET) {
    await playdl.setToken({
      spotify: {
        client_id: process.env.SPOTIFY_CLIENT_ID,
        client_secret: process.env.SPOTIFY_CLIENT_SECRET,
        refresh_token: '',
        market: 'US',
      },
    });
  }
}

module.exports = { resolveTracks };

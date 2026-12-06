import { getSpotifyAccessToken, spotifyConfigured, spotifyGet, toTrack } from '@/helpers/spotify';

// The track Rafal is playing on Spotify right now, or the last one he played.
export async function getNowPlaying() {
  if (!spotifyConfigured()) return { track: null, reason: 'not-configured' };
  const token = await getSpotifyAccessToken();

  const now = await spotifyGet('/me/player/currently-playing', token);
  if (now.status === 200) {
    const data = await now.json();
    if (data.is_playing && data.currently_playing_type === 'track' && data.item) {
      return { track: toTrack(data.item), playing: true };
    }
  }

  const recent = await spotifyGet('/me/player/recently-played?limit=1', token);
  if (!recent.ok) throw new Error(`recently-played ${recent.status}`);
  const data = await recent.json();
  return { track: toTrack(data.items?.[0]?.track), playing: false };
}

// Rafal's current WaniKani level (read-only token in WANIKANI_API_TOKEN).
export async function getWaniKaniLevel() {
  const token = process.env.WANIKANI_API_TOKEN;
  if (!token) return { level: null, reason: 'not-configured' };
  const res = await fetch('https://api.wanikani.com/v2/user', {
    headers: { Authorization: `Bearer ${token}`, 'Wanikani-Revision': '20170710' },
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`user ${res.status}`);
  const { data } = await res.json();
  return { level: data.level };
}

// Resolve to `fallback` instead of failing or holding up the page.
export function within(ms, promise, fallback) {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

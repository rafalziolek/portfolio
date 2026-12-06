import { NextResponse } from 'next/server';

// Returns the track Rafal is playing on Spotify right now, or the last one he
// played. Credentials live in env vars (see scripts/spotify-auth.mjs) and
// never reach the browser.
export const dynamic = 'force-dynamic';

async function getAccessToken() {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
  const basic = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: SPOTIFY_REFRESH_TOKEN }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  return (await res.json()).access_token;
}

const toTrack = (item) =>
  item && {
    title: item.name,
    artist: item.artists.map((a) => a.name).join(', '),
    url: item.external_urls?.spotify,
  };

function respond(body) {
  return NextResponse.json(body, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}

export async function GET() {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
    return NextResponse.json({ track: null, reason: 'not-configured' });
  }

  try {
    const token = await getAccessToken();
    const headers = { Authorization: `Bearer ${token}` };

    const now = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
      headers,
      cache: 'no-store',
    });
    if (now.status === 200) {
      const data = await now.json();
      if (data.is_playing && data.currently_playing_type === 'track' && data.item) {
        return respond({ track: toTrack(data.item), playing: true });
      }
    }

    const recent = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=1', {
      headers,
      cache: 'no-store',
    });
    if (!recent.ok) throw new Error(`recent ${recent.status}`);
    const data = await recent.json();
    return respond({ track: toTrack(data.items?.[0]?.track), playing: false });
  } catch (error) {
    console.error('now-playing:', error.message);
    return NextResponse.json({ track: null, reason: 'error' }, { status: 502 });
  }
}

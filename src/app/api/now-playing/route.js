import { NextResponse } from 'next/server';
import { getSpotifyAccessToken, spotifyConfigured, spotifyGet, toTrack } from '@/helpers/spotify';

// The track Rafal is playing on Spotify right now, or the last one he played.
export const dynamic = 'force-dynamic';

function respond(body) {
  return NextResponse.json(body, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}

export async function GET() {
  if (!spotifyConfigured()) return NextResponse.json({ track: null, reason: 'not-configured' });

  try {
    const token = await getSpotifyAccessToken();

    const now = await spotifyGet('/me/player/currently-playing', token);
    if (now.status === 200) {
      const data = await now.json();
      if (data.is_playing && data.currently_playing_type === 'track' && data.item) {
        return respond({ track: toTrack(data.item), playing: true });
      }
    }

    const recent = await spotifyGet('/me/player/recently-played?limit=1', token);
    if (!recent.ok) throw new Error(`recently-played ${recent.status}`);
    const data = await recent.json();
    return respond({ track: toTrack(data.items?.[0]?.track), playing: false });
  } catch (error) {
    console.error('now-playing:', error.message);
    return NextResponse.json({ track: null, reason: 'error' }, { status: 502 });
  }
}

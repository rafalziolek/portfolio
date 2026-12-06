import { NextResponse } from 'next/server';
import { getSpotifyAccessToken, spotifyConfigured, spotifyGet, toTrack } from '@/helpers/spotify';

// A page of Rafal's Spotify listening history, oldest first. Pass `before`
// (a unix-ms cursor from the previous page) to get older plays. Spotify only
// keeps roughly the last 50 plays available through this endpoint.
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!spotifyConfigured()) {
    return NextResponse.json({ error: 'Spotify is not configured' }, { status: 503 });
  }

  const before = request.nextUrl.searchParams.get('before');
  if (before !== null && !/^\d+$/.test(before)) {
    return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
  }

  try {
    const token = await getSpotifyAccessToken();
    const query = new URLSearchParams({ limit: '50' });
    if (before) query.set('before', before);

    const res = await spotifyGet(`/me/player/recently-played?${query}`, token);
    if (!res.ok) throw new Error(`recently-played ${res.status}`);
    const data = await res.json();

    const tracks = (data.items ?? [])
      .map((item) => {
        const track = toTrack(item.track);
        return track?.cover ? { ...track, playedAt: item.played_at } : null;
      })
      .filter(Boolean)
      .reverse();

    const nextBefore = data.cursors?.before;
    return NextResponse.json(
      { tracks, nextBefore: tracks.length && nextBefore ? String(nextBefore) : null },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('listening-history:', error.message);
    return NextResponse.json({ error: 'Listening history is unavailable' }, { status: 502 });
  }
}

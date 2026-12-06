import { NextResponse } from 'next/server';
import { getNowPlaying } from '@/helpers/live';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const body = await getNowPlaying();
    return NextResponse.json(body, {
      headers: body.track ? { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } : {},
    });
  } catch (error) {
    console.error('now-playing:', error.message);
    return NextResponse.json({ track: null, reason: 'error' }, { status: 502 });
  }
}

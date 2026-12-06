import { NextResponse } from 'next/server';
import { getWaniKaniLevel } from '@/helpers/live';

// The token never reaches the browser; only the level does.
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const body = await getWaniKaniLevel();
    return NextResponse.json(body, {
      headers: body.level ? { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } : {},
    });
  } catch (error) {
    console.error('wanikani:', error.message);
    return NextResponse.json({ level: null, reason: 'error' }, { status: 502 });
  }
}

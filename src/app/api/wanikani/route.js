import { NextResponse } from 'next/server';

// Rafal's current WaniKani level. The read-only API token lives in
// WANIKANI_API_TOKEN (.env.local / Vercel) and never reaches the browser.
export const dynamic = 'force-dynamic';

export async function GET() {
  const token = process.env.WANIKANI_API_TOKEN;
  if (!token) return NextResponse.json({ level: null, reason: 'not-configured' });

  try {
    const res = await fetch('https://api.wanikani.com/v2/user', {
      headers: { Authorization: `Bearer ${token}`, 'Wanikani-Revision': '20170710' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`user ${res.status}`);
    const { data } = await res.json();
    return NextResponse.json(
      { level: data.level },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
    );
  } catch (error) {
    console.error('wanikani:', error.message);
    return NextResponse.json({ level: null, reason: 'error' }, { status: 502 });
  }
}

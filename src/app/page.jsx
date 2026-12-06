import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import RevealIntro from '@/components/RevealIntro/RevealIntro';
import { REVEAL_COOKIE } from '@/components/RevealIntro/cookie';
import { getNowPlaying, getWaniKaniLevel, within } from '@/helpers/live';
import styles from './page.module.scss';

const areal = localFont({
  src: './fonts/ABCArealSuperfamilyVariable.woff2',
  weight: '400 700',
  style: 'normal',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});

export const metadata = {
  title: 'Rafal J. Ziolek — Software Designer',
  description: 'Software designer living in Warsaw, Poland. Currently building design systems at Netflix.',
};

const CONNECT = [
  { name: 'X', sep: ',', handle: '@rafal_ziolek', href: 'https://x.com/rafal_ziolek' },
  { name: 'Instagram', sep: ',', handle: '@rafal.ziolek', href: 'https://www.instagram.com/rafal.ziolek/' },
  { name: 'Are.na', sep: '', handle: '@rafalziolek', href: 'https://www.are.na/rafal-ziolek' },
];

// Rendered per request: the reveal progress comes from a cookie, so a refresh
// renders the already-revealed lines from the first byte.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const count = Number(cookies().get(REVEAL_COOKIE)?.value) || 1;
  const [{ track }, { level }] = await Promise.all([
    within(1500, getNowPlaying(), { track: null }),
    within(1500, getWaniKaniLevel(), { level: null }),
  ]);

  return (
    <main className={`${styles.page} ${areal.className}`}>
      <div className={styles.content}>
        <header className={styles.intro}>
          <h1 className={styles.heading}>Rafal J. Ziolek</h1>
          <RevealIntro initialCount={count} initialTrack={track} initialLevel={level} />
        </header>
        <section aria-labelledby='connect-heading' className={styles.connect}>
          <h2 id='connect-heading' className={styles.heading}>Connect</h2>
          <ul className={styles.links}>
            {CONNECT.map(({ name, sep, handle, href }) => (
              <li key={href}>
                <a href={href}>{name}</a>
                {sep} <span className={styles.muted}>{handle}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

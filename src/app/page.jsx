import localFont from 'next/font/local';
import RevealIntro from '@/components/RevealIntro/RevealIntro';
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
  { name: 'Are.na', sep: ',', handle: '@rafalziolek', href: 'https://www.are.na/rafalziolek' },
];

export default function Home() {
  return (
    <main className={`${styles.page} ${areal.className}`}>
      <div className={styles.content}>
        <header className={styles.intro}>
          <h1 className={styles.heading}>Rafal J. Ziolek</h1>
          <RevealIntro />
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
      <div className={styles.marks} aria-hidden='true'>
        {['tl', 'tr', 'bl', 'br'].map((corner) => (
          <span key={corner} className={styles.mark} data-corner={corner} />
        ))}
      </div>
    </main>
  );
}

import localFont from 'next/font/local';
import RevealIntro from '@/components/RevealIntro/RevealIntro';
import CenterOnLoad from '@/components/CenterOnLoad/CenterOnLoad';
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
  { label: 'X,', handle: '@rafal_ziolek', href: 'https://x.com/rafal_ziolek' },
  { label: 'Instagram,', handle: '@rafal.ziolek', href: 'https://www.instagram.com/rafal.ziolek/' },
  { label: 'Are.na', handle: '@rafalziolek', href: 'https://www.are.na/rafal-ziolek' },
];

export default function Home() {
  return (
    <main className={`${styles.page} ${areal.className}`}>
      <CenterOnLoad className={styles.content}>
        <header className={styles.intro}>
          <h1 className={styles.heading}>Rafal J. Ziolek</h1>
          <RevealIntro />
        </header>
        <section aria-labelledby='connect-heading' className={styles.connect}>
          <h2 id='connect-heading' className={styles.heading}>Connect</h2>
          <ul className={styles.links}>
            {CONNECT.map(({ label, handle, href }) => (
              <li key={href}>
                <a href={href}>
                  {label} <span className={styles.muted}>{handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </CenterOnLoad>
    </main>
  );
}

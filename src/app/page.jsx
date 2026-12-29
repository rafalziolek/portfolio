import localFont from 'next/font/local';
import ConnectList from '@/components/ConnectList/ConnectList';
import RevealIntro from '@/components/RevealIntro/RevealIntro';
import '@/styles/portfolio-tokens.scss';
import styles from './page.module.scss';

const areal = localFont({
  src: './fonts/ABCArealSuperfamilyVariable.woff2',
  weight: '400 700',
  style: 'normal',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});

export const metadata = {
  title: 'Rafał J. Ziółek — Software Designer',
  description: 'Software designer living in Warsaw, Poland. Currently building design systems at Netflix.',
};

const CONNECT = [
  { name: 'X', handle: '@rafal_ziolek', href: 'https://x.com/rafal_ziolek' },
  { name: 'Instagram', handle: '@rafal.ziolek', href: 'https://www.instagram.com/rafal.ziolek/' },
  { name: 'Are.na', handle: '@rafalziolek', href: 'https://www.are.na/rafalziolek' },
];

export default function Home() {
  return (
    <main className={`${styles.page} ${areal.className}`}>
      <div className={styles.topFade} aria-hidden="true" />
      <div className={styles.content}>
        <header className={styles.intro}>
          <h1 className={styles.heading}>Rafał J. Ziółek</h1>
          <RevealIntro />
        </header>
        <ConnectList id='connect-heading' heading='Connect' links={CONNECT} />
      </div>
    </main>
  );
}

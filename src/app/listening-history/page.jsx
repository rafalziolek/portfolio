import localFont from 'next/font/local';
import Link from 'next/link';
import ListeningHistory from '@/components/ListeningHistory/ListeningHistory';
import styles from '@/components/ListeningHistory/ListeningHistory.module.scss';

const areal = localFont({
  src: '../fonts/ABCArealSuperfamilyVariable.woff2',
  weight: '400 700',
  style: 'normal',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});

export const metadata = {
  title: 'Listening history — Rafal J. Ziolek',
  description: 'What Rafal has been listening to on Spotify.',
};

export default function ListeningHistoryPage() {
  return (
    <div className={`${styles.page} ${areal.className}`}>
      <header className={styles.header}>
        <p className={styles.heading}>
          <Link href='/'>Rafal J. Ziolek</Link>
        </p>
        <h1 className={styles.muted}>Listening history</h1>
      </header>
      <ListeningHistory />
    </div>
  );
}

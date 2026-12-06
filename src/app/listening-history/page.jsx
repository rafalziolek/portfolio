import localFont from 'next/font/local';
import Link from 'next/link';
import ListeningHistory from '@/components/ListeningHistory/ListeningHistory';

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
    <div className={areal.className}>
      <ListeningHistory />
      <Link
        href='/'
        style={{
          position: 'fixed',
          top: 16,
          left: 16,
          zIndex: 90,
          color: '#fff',
          fontSize: 15,
          textDecoration: 'underline 1px',
          textUnderlinePosition: 'from-font',
        }}
      >
        Rafal J. Ziolek
      </Link>
    </div>
  );
}

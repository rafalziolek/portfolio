'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './ListeningHistory.module.scss';

// Back to the homepage. A client-side navigation, so the intro keeps what was
// revealed. Escape does the same.
export default function CloseButton() {
  const router = useRouter();

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && router.push('/');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  return (
    <Link href='/' className={styles.close} aria-label='Close listening history'>
      <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'>
        <path d='M1 1l12 12M13 1L1 13' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' />
      </svg>
    </Link>
  );
}

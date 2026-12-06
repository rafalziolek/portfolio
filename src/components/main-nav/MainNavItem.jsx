'use client';
import styles from './MainNav.module.scss';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
function MainNavItem({ children, href }) {
  const pathname = usePathname();
  const isActive = pathname === href;
  return (
    <Link
      href={href}
      className={`${styles['main-nav-link']} ${isActive ? styles.active : ''}`}
    >
      <span className={styles['link-label']}>{children}</span>
    </Link>
  );
}

export default MainNavItem;

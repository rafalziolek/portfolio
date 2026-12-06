'use client';

import { usePathname } from 'next/navigation';
import styles from './footer.module.scss';
import Text from '@/components/Text/text';
import Image from 'next/image';

function Footer() {
  const pathname = usePathname();
  if (pathname === '/' || pathname === '/listening-history') return null;

  return (
    <>
      <footer className={styles.footer}>
        <div className={styles.wrapper}>
          <Text type='display-heading' as='h3'>
            <a href='https://twitter.com/rafal_ziolek'>Twitter</a>,{' '}
            <a href='https://www.linkedin.com/in/rafal-ziolek/'>LinkedIn</a>,{' '}
            <a href='mailto:rafal.j.ziolek@gmail.com'>
              rafal.j.ziolek@gmail.com
            </a>
          </Text>
          <div className={styles['footer-text']}>
            <Text as='p' type='body'>
              Special thanks to my cats,{' '}
              <span>
                <Image
                  src='/tesla.jpg'
                  height={128}
                  width={128}
                  alt=''
                  className={styles['cat-avatar']}
                />
                Tesla
              </span>{' '}
              and{' '}
              <span>
                <Image
                  src='/newton.jpg'
                  height={128}
                  width={128}
                  alt=''
                  className={styles['cat-avatar']}
                />
                Newton
              </span>
              , for providing emotional support while building this website.
            </Text>
          </div>
        </div>
      </footer>
      <VerticalLines />
    </>
  );
}

export default Footer;

function VerticalLines() {
  const linesArr = Array.from(Array(20).keys());
  const numOfLines = linesArr.length;

  return (
    <div className={styles['lines-wrapper']}>
      {linesArr.map((num, index) => {
        const marginValue = Math.floor((numOfLines - index) / 2) - 1;
        return (
          <span
            key={index}
            style={{
              borderBottomWidth: `${index / 2}px`,
              marginBlock: marginValue > 0 ? `${marginValue}px` : '0',
            }}
            className={styles.line}
          ></span>
        );
      })}
    </div>
  );
}

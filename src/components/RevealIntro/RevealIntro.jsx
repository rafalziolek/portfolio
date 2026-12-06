'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import styles from './RevealIntro.module.scss';

// Each entry is one paragraph of the intro. `lead` is the bright part,
// `more` is the muted follow-up, `preview` is the tease shown on hover
// before the line is revealed. Links without a known URL render as
// underlined text until one is added.
const LINES = [
  {
    lead: (
      <>
        I&apos;m a software designer living in Warsaw, Poland. Currently building design systems at{' '}
        <a href='https://www.netflix.com/'>Netflix</a>.
      </>
    ),
  },
  {
    preview: "Previously I've", lead: "Previously I've spent time at Docplanner.",
    more: (
      <>
        Worked on software for healthcare professionals and built Watson with{' '}
        <span className={styles.underline}>great people</span>.
      </>
    ),
  },
  {
    preview: 'I am also', lead: 'I am also a photographer.',
    more: (
      <>
        Find me on IG on <a href='https://www.instagram.com/rafal.ziolek/'>@rafal.ziolek</a> and{' '}
        <a href='https://www.instagram.com/notactialphotographer/'>@notactialphotographer</a>
      </>
    ),
  },
  { preview: 'I have two', lead: 'I have two cats.', more: 'Tesla and Newton.' },
  { preview: 'I love to', lead: 'I love to cook and bake.', more: 'Been focusing on Shokupans lately.' },
  { preview: 'I am also', lead: 'I am also learning Japanese.', more: 'My current WaniKani level is 5' },
  { preview: 'Still wanna', lead: 'Still wanna do this? Ok.', emphasis: true },
  {
    preview: 'I also work', lead: 'I also work out and run.',
    more: (
      <>
        You can even <span className={styles.underline}>check my log</span>.
      </>
    ),
  },
  {
    preview: 'Last song', lead: 'Last song I listened to was X by Y.',
    more: (
      <>
        You can also <span className={styles.underline}>check my log</span> here lol
      </>
    ),
  },
];

export default function RevealIntro() {
  const [count, setCount] = useState(1);
  const [justRevealed, setJustRevealed] = useState(false);
  const done = count >= LINES.length;
  const reduceMotion = useReducedMotion();

  return (
    <div className={styles.intro}>
      <ol id='intro-lines' className={styles.list} aria-live='polite'>
        {LINES.slice(0, count).map((line, i) => (
          <li
            key={i}
            className={line.emphasis ? styles.emphasis : styles.line}
            data-initial={i === 0 || undefined}
          >
            {line.lead}
            {line.more && <span className={styles.muted}> {line.more}</span>}
          </li>
        ))}
      </ol>
      {!done && (
        // `layout` glides the button to its new spot as each line pushes it down.
        <motion.div
          layout={!reduceMotion}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className={styles.revealRow}
        >
          <button
            type='button'
            className={styles.reveal}
            onClick={() => {
              setCount((c) => c + 1);
              setJustRevealed(true);
            }}
            onPointerLeave={() => setJustRevealed(false)}
            data-just-revealed={justRevealed || undefined}
            aria-controls='intro-lines'
            aria-label='Show the next line'
          >
            <span className={styles.dot} aria-hidden='true'>→</span>
            <span className={styles.preview} aria-hidden='true'>
              {LINES[count].preview}…
            </span>
          </button>
        </motion.div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TextMorph } from 'torph/react';
import styles from './RevealIntro.module.scss';

// Each entry is one paragraph of the intro. `lead` is the bright part,
// `more` is the muted follow-up, `preview` is the tease shown on hover
// before the line is revealed. `moreText` is the plain-text version of a
// rich `more`, used while the line morphs in. Links without a known URL render as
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
    moreText: 'Worked on software for healthcare professionals and built Watson with great people.',
    more: (
      <>
        Worked on software for healthcare professionals and built Watson with{' '}
        <span className={styles.underline}>great people</span>.
      </>
    ),
  },
  {
    preview: 'I am also', lead: 'I am also a photographer.',
    moreText: 'Find me on IG on @rafal.ziolek and @notactialphotographer',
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
    moreText: 'You can even check my log.',
    more: (
      <>
        You can even <span className={styles.underline}>check my log</span>.
      </>
    ),
  },
  {
    preview: 'Last song', lead: 'Last song I listened to was X by Y.',
    moreText: 'You can also check my log here lol',
    more: (
      <>
        You can also <span className={styles.underline}>check my log</span> here lol
      </>
    ),
  },
];

// A freshly revealed line. It mounts showing exactly what the hover preview
// showed (or nothing), then morphs to the full text so the teased words stay
// put and only the rest arrives. Once settled it swaps to the rich version
// with links.
function MorphLine({ line, fromPreview }) {
  const [phase, setPhase] = useState('start'); // start → morphing → settled
  const [pending, setPending] = useState(line.more ? 2 : 1);

  useEffect(() => {
    const id = requestAnimationFrame(() => setPhase('morphing'));
    // Safety net in case a morph never reports completion.
    const fallback = setTimeout(() => setPhase('settled'), 800);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    if (pending === 0) setPhase('settled');
  }, [pending]);

  if (phase === 'settled') return <LineContent line={line} />;

  const start = phase === 'start';
  const lead = start ? (fromPreview ? `${line.preview}…` : '') : line.lead;
  const more = start ? '' : line.moreText ?? line.more;
  const done = () => setPending((n) => n - 1);
  const morph = { duration: 260, onAnimationComplete: done, onAnimationCancel: done };

  return (
    <>
      <TextMorph {...morph} className={start && fromPreview ? styles.previewTone : styles.leadTone}>
        {lead}
      </TextMorph>
      {line.more && (
        <span className={styles.muted}>
          {' '}
          <TextMorph {...morph}>{more}</TextMorph>
        </span>
      )}
    </>
  );
}

function LineContent({ line }) {
  return (
    <>
      {line.lead}
      {line.more && <span className={styles.muted}> {line.more}</span>}
    </>
  );
}

export default function RevealIntro() {
  const [count, setCount] = useState(1);
  const [justRevealed, setJustRevealed] = useState(false);
  const [hovering, setHovering] = useState(false);
  // Index of the line being morphed in, and whether its preview was visible.
  const [morphing, setMorphing] = useState(null);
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
            data-morph={morphing?.index === i || undefined}
          >
            {morphing?.index === i && !reduceMotion ? (
              <MorphLine line={line} fromPreview={morphing.fromPreview} />
            ) : (
              <LineContent line={line} />
            )}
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
              setMorphing({ index: count, fromPreview: hovering && !justRevealed });
              setCount((c) => c + 1);
              setJustRevealed(true);
            }}
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => {
              setHovering(false);
              setJustRevealed(false);
            }}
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

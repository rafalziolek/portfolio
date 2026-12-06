'use client';

import { Children, cloneElement, isValidElement, useEffect, useRef, useState } from 'react';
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

// Wrap every word of a rich line in its own span, numbering them in reading
// order. Words before `skip` (the ones the hover preview already showed) are
// left plain so they don't animate; the rest fade in one after another. The
// line keeps its real links and underlines the whole time, and the spans
// stay put on later renders, so nothing replays or swaps out.
function splitWords(node, state) {
  if (typeof node === 'string') {
    return node.split(/(\s+)/).map((part, i) => {
      if (!part || /^\s+$/.test(part)) return part;
      const n = state.n++;
      if (n < state.skip) return part;
      return (
        <span key={`w${n}-${i}`} className={styles.word} style={{ '--i': n - state.skip }}>
          {part}
        </span>
      );
    });
  }
  if (Array.isArray(node)) return node.map((child) => splitWords(child, state));
  if (isValidElement(node)) {
    const children = Children.toArray(node.props.children);
    return cloneElement(node, undefined, ...children.map((child) => splitWords(child, state)));
  }
  return node;
}

function RevealedLine({ line, skip }) {
  const state = { n: 0, skip };
  return (
    <>
      {splitWords(line.lead, state)}
      {line.more && <span className={styles.muted}> {splitWords(line.more, state)}</span>}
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
  // For each revealed line: how many leading words were already on screen
  // in the hover preview (those don't animate).
  const [skips, setSkips] = useState({});
  const done = count >= LINES.length;
  const reduceMotion = useReducedMotion();
  const listRef = useRef(null);

  // Keep the reader's eye in one place: after each reveal, scroll so the
  // newest line sits in the middle of the viewport.
  useEffect(() => {
    if (count < 2) return;
    const last = listRef.current?.lastElementChild;
    if (!last) return;
    const rect = last.getBoundingClientRect();
    const offset = rect.top + rect.height / 2 - window.innerHeight / 2;
    if (offset <= 0) return;
    // Add just enough space below the content for this scroll to be possible.
    // The page must reach (current scroll + offset + one viewport); the room
    // is measured from the content's bottom edge plus the page's padding.
    const main = last.closest('main');
    const content = main.firstElementChild;
    const padBottom = parseFloat(getComputedStyle(main).paddingBottom);
    const contentBottom = content.getBoundingClientRect().bottom + window.scrollY;
    const needed = window.scrollY + offset + window.innerHeight - contentBottom - padBottom;
    const root = document.documentElement;
    const room = parseFloat(root.style.getPropertyValue('--reveal-room')) || 0;
    if (needed > room) root.style.setProperty('--reveal-room', `${Math.ceil(needed)}px`);
    void root.scrollHeight; // apply the new room before scrolling into it
    window.scrollBy({ top: offset, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [count, reduceMotion]);

  return (
    <div className={styles.intro}>
      <ol ref={listRef} id='intro-lines' className={styles.list} aria-live='polite'>
        {LINES.slice(0, count).map((line, i) => (
          <li
            key={i}
            className={line.emphasis ? styles.emphasis : styles.line}
            data-initial={i === 0 || undefined}
          >
            {i === 0 ? <LineContent line={line} /> : <RevealedLine line={line} skip={skips[i] ?? 0} />}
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
              const previewShown = hovering && !justRevealed;
              const skip = previewShown ? LINES[count].preview.split(' ').length : 0;
              setSkips((prev) => ({ ...prev, [count]: skip }));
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

'use client';

import { Children, cloneElement, isValidElement, useEffect, useLayoutEffect, useState } from 'react';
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
        <a href='https://www.instagram.com/notactualphotographer/'>@notactualphotographer</a>
      </>
    ),
  },
  { preview: 'I have two', lead: 'I have two cats.', more: 'Tesla and Newton.' },
  { preview: 'I love to', lead: 'I love to cook and bake.', more: 'Been focusing on Shokupans lately.' },
  {
    // Level comes from WaniKani via /api/wanikani; 5 until it loads.
    preview: 'I am also',
    lead: 'I am also learning Japanese.',
    more: ({ level }) => `My current WaniKani level is ${level ?? 5}`,
  },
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
    // Filled from Spotify via /api/now-playing; placeholder until it loads.
    preview: 'Last song',
    lead: ({ track }) =>
      track ? (
        <>
          Last song I listened to was <a href={track.url}>{track.title}</a> by {track.artist}.
        </>
      ) : (
        'Last song I listened to was X by Y.'
      ),
    more: (
      <>
        You can also <a href='/listening-history'>check my log</a> here lol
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

// `lead` and `more` can be functions of the live data ({ track, level }).
const resolve = (part, live) => (typeof part === 'function' ? part(live) : part);

function RevealedLine({ line, skip, live }) {
  const state = { n: 0, skip };
  const more = resolve(line.more, live);
  return (
    <>
      {splitWords(resolve(line.lead, live), state)}
      {more && <span className={styles.muted}> {splitWords(more, state)}</span>}
    </>
  );
}

function LineContent({ line, live }) {
  const more = resolve(line.more, live);
  return (
    <>
      {resolve(line.lead, live)}
      {more && <span className={styles.muted}> {more}</span>}
    </>
  );
}

// Remember how far the intro was revealed (and the live data) for this tab,
// so coming back from another page doesn't start over.
const STORAGE_KEY = 'intro-reveal';
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function RevealIntro() {
  const [count, setCount] = useState(1);
  const [justRevealed, setJustRevealed] = useState(false);
  const [hovering, setHovering] = useState(false);
  // For each revealed line: how many leading words were already on screen
  // in the hover preview (those don't animate).
  const [skips, setSkips] = useState({});
  const done = count >= LINES.length;
  const reduceMotion = useReducedMotion();
  const [track, setTrack] = useState(null);
  const [level, setLevel] = useState(null);
  const live = { track, level };
  // Lines restored from a previous visit render statically (no word animation).
  const [restored, setRestored] = useState(1);
  const [hydrated, setHydrated] = useState(false);

  useIsoLayoutEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
      if (saved) {
        const n = Math.min(Math.max(saved.count ?? 1, 1), LINES.length);
        setCount(n);
        setRestored(n);
        if (saved.track) setTrack(saved.track);
        if (saved.level) setLevel(saved.level);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ count, track, level }));
    } catch {}
  }, [hydrated, count, track, level]);

  useEffect(() => {
    fetch('/api/now-playing')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.track && setTrack(data.track))
      .catch(() => {});
    fetch('/api/wanikani')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.level && setLevel(data.level))
      .catch(() => {});
  }, []);

  return (
    <div className={styles.intro}>
      <ol id='intro-lines' className={styles.list} aria-live='polite'>
        {LINES.slice(0, count).map((line, i) => (
          <li
            key={i}
            className={line.emphasis ? styles.emphasis : styles.line}
            data-initial={i === 0 || undefined}
          >
            {i < restored ? <LineContent line={line} live={live} /> : <RevealedLine line={line} skip={skips[i] ?? 0} live={live} />}
          </li>
        ))}
      </ol>
      {!done && (
        // `layout` glides the button to its new spot as each line pushes it down.
        <motion.div
          layout={hydrated && !reduceMotion}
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
            <span className={styles.dot} aria-hidden='true'>
              <svg viewBox='2.002 1.729 14.011 12.548' width='14' height='12.54'>
                <path
                  fill='currentColor'
                  d='M15.209 8.013L11.857 10.971 10.077 12.726C9.953 12.847 9.882 13.028 9.882 13.21 9.882 13.596 10.192 13.881 10.585 13.881 10.773 13.881 10.953 13.809 11.126 13.65L16.419 8.54C16.582 8.382 16.67 8.203 16.67 8.013 16.67 7.822 16.582 7.643 16.419 7.485L11.109 2.359C10.951 2.207 10.773 2.146 10.585 2.146 10.192 2.146 9.882 2.421 9.882 2.815 9.882 2.997 9.955 3.18 10.077 3.299L11.857 5.046ZM15.2 7.45L12.622 7.318 7.069 7.317C4.136 7.317 3.104 6.149 3.104 3.284 3.113 2.939 3.116 2.637 3.124 2.394 3.124 1.98 2.833 1.704 2.415 1.704 1.986 1.704 1.792 1.972 1.729 2.279 1.675 2.512 1.658 2.902 1.658 3.355 1.658 7.089 3.204 8.709 7.002 8.709L12.622 8.707 15.191 8.584C15.523 8.568 15.791 8.323 15.791 8.013 15.791 7.702 15.531 7.458 15.2 7.45Z'
                />
              </svg>
            </span>
            <span className={styles.preview} aria-hidden='true'>
              {LINES[count].preview}…
            </span>
          </button>
        </motion.div>
      )}
    </div>
  );
}

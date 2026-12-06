'use client';

import { Children, cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { DialRoot, useDialKit } from 'dialkit';
import 'dialkit/styles.css';
import styles from './RevealIntro.module.scss';

// Each entry is one paragraph of the intro. `lead` is the bright part,
// `more` is the muted follow-up, `preview` is the tease shown on hover
// before the line is revealed. Links without a known URL render as
// underlined text until one is added.
const LINES = [
  {
    lead: (
      <>
        I&apos;m a software designer living in Warsaw, Poland. Currently building design systems at Netflix.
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
    needs: 'level',
    more: ({ level }) => `My current WaniKani level is ${level ?? 5}`,
  },
  { preview: 'Still wanna', lead: 'Still wanna do this? Ok.', emphasis: true },
  {
    preview: 'I also work', lead: 'I also work out and run.',
    more: 'Healthy body, healthy mind.',
  },
  {
    // Filled from Spotify via /api/now-playing; placeholder until it loads.
    preview: 'Last song',
    needs: 'track',
    lead: ({ track }) =>
      track ? (
        <>
          Last song I listened to was <a href={track.url}>{track.title}</a> by {track.artist}.
        </>
      ) : (
        'Last song I listened to was X by Y.'
      ),
  },
];

// Wrap every word of a rich line in its own span, numbering them in reading
// order. Words before `skip` (the ones the hover preview already showed) don't
// animate; the rest fade in one after another, and the spans stay put on later
// renders, so nothing replays or swaps out.
// Inside a link (or an underlined span) the underline moves from the link onto
// each word, so it fades in with its word instead of showing up first. Each
// word keeps its trailing space, so the underline stays continuous.
function splitWords(node, state, underlined = false) {
  if (typeof node === 'string') {
    return node.split(/(?<=\s)(?=\S)/).map((part, i) => {
      if (!/\S/.test(part)) return part;
      const n = state.n++;
      const still = n < state.skip;
      if (still && !underlined) return part;
      const className = [still ? null : styles.word, underlined ? styles.wordUnderline : null]
        .filter(Boolean)
        .join(' ');
      return (
        <span key={`w${n}-${i}`} className={className} style={still ? undefined : { '--i': n - state.skip }}>
          {part}
        </span>
      );
    });
  }
  if (Array.isArray(node)) return node.map((child) => splitWords(child, state, underlined));
  if (isValidElement(node)) {
    const isUnderlined = node.type === 'a' || node.type === Link || node.props.className === styles.underline;
    const children = Children.toArray(node.props.children);
    const props = isUnderlined
      ? { className: [node.props.className, styles.splitUnderline].filter(Boolean).join(' ') }
      : undefined;
    return cloneElement(node, props, ...children.map((child) => splitWords(child, state, underlined || isUnderlined)));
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

// The phone button's label for each click, in order; the Moar run starts on
// the click that reveals "Still wanna do this? Ok.". The last one sticks.
const MORE_LABELS = ['Read more', 'More', 'Keep going', 'Mooore', 'Moooooore', 'Moar!', 'Moar!!', 'Moar!!!'];

// Matches the 640px breakpoint in the SCSS.
const isPhone = () => window.matchMedia('(max-width: 640px)').matches;

// Reveal progress lives in the client JS module: it survives navigating
// within the site (to another page and back), so the first render
// on return already has the revealed lines. A refresh starts over.
const store = { count: null, track: null, level: null, requested: new Set() };

// Live data, fetched just in time: when a line that needs it is one or two
// clicks away, so it's there by the time the line is revealed.
const LIVE = {
  track: { url: '/api/now-playing', pick: (data) => data?.track },
  level: { url: '/api/wanikani', pick: (data) => data?.level },
};
const PREFETCH_AHEAD = 2;

export default function RevealIntro() {
  const [count, setCount] = useState(() => Math.min(store.count ?? 1, LINES.length));
  const [justRevealed, setJustRevealed] = useState(false);
  const [hovering, setHovering] = useState(false);
  // For each revealed line: how many leading words were already on screen
  // in the hover preview (those don't animate).
  const [skips, setSkips] = useState({});
  const done = count >= LINES.length;
  const reduceMotion = useReducedMotion();
  const [track, setTrack] = useState(() => store.track);
  const [level, setLevel] = useState(() => store.level);
  const live = { track, level };
  // Lines already shown on a previous visit render statically (no word animation).
  const [restored] = useState(() => count);

  // Click feedback on the arrow, tunable live in DialKit (dev only; the panel
  // isn't rendered in production, where the values below are the defaults).
  // Focus and selection styles to compare (see _portfolio-theme.scss).
  const look = useDialKit(
    'Focus & selection',
    {
      focus: {
        type: 'select',
        options: [
          { value: 'outline', label: 'Outline' },
          { value: 'highlight', label: 'Highlight links' },
          { value: 'ring', label: 'Accent ring' },
        ],
        default: 'outline',
      },
      selection: {
        type: 'select',
        options: [
          { value: 'tint', label: 'Stone tint' },
          { value: 'invert', label: 'Inverted' },
          { value: 'accent', label: 'Blue tint' },
        ],
        default: 'tint',
      },
    },
    { persist: true }
  );
  useEffect(() => {
    document.documentElement.dataset.focus = look.focus;
    document.documentElement.dataset.selection = look.selection;
  }, [look.focus, look.selection]);

  const arrowRef = useRef(null);
  const playArrowRef = useRef(() => {});
  const arrow = useDialKit(
    'Reveal arrow',
    {
      variant: {
        type: 'select',
        options: [
          { value: 'down', label: 'Scale down' },
          { value: 'up', label: 'Scale up' },
          { value: 'squash', label: 'Squash & stretch' },
        ],
        default: 'down',
      },
      amount: [0.25, 0, 0.6, 0.01],
      press: [0.07, 0.02, 0.3, 0.01],
      spring: { type: 'spring', stiffness: 600, damping: 14, mass: 1 },
      icon: {
        type: 'select',
        options: [
          { value: 'arrow', label: 'Arrow' },
          { value: 'enter', label: 'Return' },
        ],
        default: 'arrow',
      },
      animation: {
        type: 'select',
        options: [
          { value: 'breathing', label: 'Breathing' },
          { value: 'blinking', label: 'Blinking' },
        ],
        default: 'breathing',
      },
      period: [2.4, 0.4, 6, 0.1],
      minOpacity: [0.2, 0, 1, 0.05],
      returnScale: [0.15, 0, 0.4, 0.01],
      play: { type: 'action', label: 'Play' },
    },
    { persist: true, onAction: (path) => path === 'play' && playArrowRef.current() }
  );
  // Press on pointer/key down and hold there; spring back on release. The
  // reveal itself still happens on click.
  const pressedRef = useRef(false);
  const pressArrow = () => {
    if (isPhone()) return pressPlus();
    const el = arrowRef.current;
    if (!el || pressedRef.current) return;
    // The Return icon holds at full opacity and scales up slightly while
    // pressed; its cycle restarts from full on release.
    if (arrow.icon === 'enter') {
      pressedRef.current = true;
      el.setAttribute('data-pressed', '');
      if (!reduceMotion) {
        animate(el, { scale: 1 + arrow.returnScale }, { duration: arrow.press, ease: 'easeOut' });
      }
      return;
    }
    if (reduceMotion) return;
    pressedRef.current = true;
    const { variant, amount, press } = arrow;
    const peak =
      variant === 'up'
        ? { scale: 1 + amount }
        : variant === 'squash'
        ? { scaleX: 1 + amount, scaleY: 1 - amount }
        : { scale: 1 - amount };
    animate(el, peak, { duration: press, ease: 'easeOut' });
  };
  // For squash & stretch the spring's overshoot is the stretch.
  // Phone "More" button: a small press-in that springs back on release.
  const plusRef = useRef(null);
  const pressPlus = () => {
    const el = plusRef.current;
    if (!el || pressedRef.current) return;
    pressedRef.current = true;
    if (!reduceMotion) animate(el, { scale: 0.95 }, { duration: arrow.press, ease: 'easeOut' });
  };
  const releaseArrow = () => {
    if (isPhone()) {
      const el = plusRef.current;
      if (!el || !pressedRef.current) return;
      pressedRef.current = false;
      animate(el, { scale: 1 }, arrow.spring);
      return;
    }
    const el = arrowRef.current;
    if (!el || !pressedRef.current) return;
    pressedRef.current = false;
    el.removeAttribute('data-pressed');
    animate(el, { scale: 1, scaleX: 1, scaleY: 1 }, arrow.spring);
  };
  playArrowRef.current = () => {
    pressArrow();
    window.setTimeout(releaseArrow, arrow.press * 1000 + 60);
  };

  // On phones the page is bottom-aligned: once it's taller than the screen,
  // keep it pinned to the bottom so new lines push the text up rather than
  // landing below the fold.
  const pinBottomRef = useRef(false);
  const atBottom = () =>
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  useLayoutEffect(() => {
    if (isPhone()) window.scrollTo(0, document.documentElement.scrollHeight);
  }, []);
  useLayoutEffect(() => {
    if (!pinBottomRef.current) return;
    pinBottomRef.current = false;
    window.scrollTo(0, document.documentElement.scrollHeight);
  }, [count]);

  const reveal = () => {
    if (count >= LINES.length) return;
    pinBottomRef.current = isPhone() && atBottom();
    const previewShown = hovering && !justRevealed;
    const skip = previewShown ? LINES[count].preview.split(' ').length : 0;
    setSkips((prev) => ({ ...prev, [count]: skip }));
    setCount((c) => Math.min(c + 1, LINES.length));
    setJustRevealed(true);
  };

  // Enter anywhere on the page reveals the next line too (pressed on key
  // down, revealed on key up, like the button). Not while typing, or when a
  // link or another control has focus and Enter means something else there.
  const keyRef = useRef({});
  keyRef.current = { reveal, pressArrow, releaseArrow };
  useEffect(() => {
    let held = false;
    const ignore = (event) => {
      const el = event.target;
      if (!(el instanceof Element) || el === document.body) return false;
      return Boolean(el.closest('input, textarea, select, a, button, [contenteditable], .dialkit-root'));
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Enter' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (ignore(event)) return;
      event.preventDefault();
      held = true;
      keyRef.current.pressArrow();
    };
    const onKeyUp = (event) => {
      if (event.key !== 'Enter' || !held) return;
      held = false;
      keyRef.current.releaseArrow();
      keyRef.current.reveal();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    Object.assign(store, { count, track, level });
  }, [count, track, level]);

  useEffect(() => {
    const setters = { track: setTrack, level: setLevel };
    LINES.forEach((line, i) => {
      const key = line.needs;
      // Line i is revealed after (i - count + 1) more clicks.
      if (!key || i - count + 1 > PREFETCH_AHEAD || store.requested.has(key)) return;
      store.requested.add(key);
      fetch(LIVE[key].url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const value = LIVE[key].pick(data);
          if (value) {
            store[key] = value;
            setters[key](value);
          } else store.requested.delete(key);
        })
        .catch(() => store.requested.delete(key));
    });
  }, [count]);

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
          layout={!reduceMotion}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className={styles.revealRow}
          data-next-emphasis={LINES[count].emphasis || undefined}
        >
          <button
            type='button'
            className={styles.reveal}
            onClick={reveal}
            onPointerDown={(event) => event.button === 0 && pressArrow()}
            onPointerUp={releaseArrow}
            onPointerCancel={releaseArrow}
            onKeyDown={(event) => (event.key === ' ' || event.key === 'Enter') && !event.repeat && pressArrow()}
            onKeyUp={releaseArrow}
            onBlur={releaseArrow}
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => {
              releaseArrow();
              setHovering(false);
              setJustRevealed(false);
            }}
            data-just-revealed={justRevealed || undefined}
            aria-controls='intro-lines'
            aria-label='Show the next line'
          >
            <span className={styles.dot} data-icon={arrow.icon} aria-hidden='true'>
              {arrow.icon === 'enter' ? (
                <svg
                  ref={arrowRef}
                  className={styles.enterKey}
                  data-animation={arrow.animation}
                  style={{ '--period': `${arrow.period}s`, '--min-opacity': arrow.minOpacity }}
                  viewBox='0 0 20 18.5577'
                  fill='currentColor'
                >
                  <path d='M19.0424 11.1792C19.0424 10.786 18.7266 10.4844 18.3363 10.464L15.2242 10.3296H3.12439C2.12995 10.3296 1.68957 9.88561 1.68957 8.84537V3.16472C1.68957 2.15537 2.12791 1.71138 3.12439 1.71138H8.43C8.95498 1.71138 9.2989 1.33042 9.2989 0.85974C9.2989 0.380953 8.95296 0 8.42798 0H3.12439C0.91307 0 0 0.924855 0 3.16472V8.84537C0 11.0143 0.91307 12.041 3.12439 12.041H15.2242L18.3363 11.8944C18.7266 11.8842 19.0424 11.5846 19.0424 11.1792ZM20 11.1792C20 10.9449 19.9055 10.7229 19.7164 10.5415L14.1387 5.00355C13.9798 4.83447 13.7303 4.73871 13.5292 4.73871C13.0243 4.73871 12.6864 5.08102 12.6864 5.58016C12.6864 5.82465 12.7708 6.02031 12.9177 6.16904L15.6543 8.87176L17.9943 10.9019V11.4687L15.6543 13.4989L12.9177 16.1914C12.7708 16.3503 12.6864 16.5337 12.6864 16.7803C12.6864 17.2774 13.0243 17.6319 13.5292 17.6319C13.7303 17.6319 13.9798 17.526 14.1387 17.365L19.7164 11.8271C19.9055 11.6376 20 11.4156 20 11.1792Z' />
                </svg>
              ) : (
                <svg
                  ref={arrowRef}
                  viewBox='2.002 1.729 14.011 12.548'
                  width='14'
                  height='12.54'
                  style={{ transformOrigin: '50% 50%' }}
                >
                  <path
                    fill='currentColor'
                    d='M15.209 8.013L11.857 10.971 10.077 12.726C9.953 12.847 9.882 13.028 9.882 13.21 9.882 13.596 10.192 13.881 10.585 13.881 10.773 13.881 10.953 13.809 11.126 13.65L16.419 8.54C16.582 8.382 16.67 8.203 16.67 8.013 16.67 7.822 16.582 7.643 16.419 7.485L11.109 2.359C10.951 2.207 10.773 2.146 10.585 2.146 10.192 2.146 9.882 2.421 9.882 2.815 9.882 2.997 9.955 3.18 10.077 3.299L11.857 5.046ZM15.2 7.45L12.622 7.318 7.069 7.317C4.136 7.317 3.104 6.149 3.104 3.284 3.113 2.939 3.116 2.637 3.124 2.394 3.124 1.98 2.833 1.704 2.415 1.704 1.986 1.704 1.792 1.972 1.729 2.279 1.675 2.512 1.658 2.902 1.658 3.355 1.658 7.089 3.204 8.709 7.002 8.709L12.622 8.707 15.191 8.584C15.523 8.568 15.791 8.323 15.791 8.013 15.791 7.702 15.531 7.458 15.2 7.45Z'
                  />
                </svg>
              )}
            </span>
            {/* On phones there's no hover or margin to hang an icon in, so the
                row shows a "More" button instead (Paper mobile frame). */}
            <span ref={plusRef} className={styles.more} aria-hidden='true'>
              <svg viewBox='0 0 14 14' width='14' height='14' fill='currentColor'>
                <path d='M7.613 12.023V1.971C7.613 1.643 7.339 1.356 7.006 1.356 6.672 1.356 6.391 1.643 6.391 1.971V12.023C6.391 12.352 6.672 12.639 7.006 12.639 7.339 12.639 7.613 12.352 7.613 12.023ZM1.98 7.613H12.032C12.36 7.613 12.64 7.331 12.64 6.997 12.64 6.664 12.36 6.382 12.032 6.382H1.98C1.645 6.382 1.365 6.664 1.365 6.997 1.365 7.331 1.645 7.613 1.98 7.613Z' />
              </svg>
              {MORE_LABELS[Math.min(count - 1, MORE_LABELS.length - 1)]}
            </span>
            <span className={styles.preview} aria-hidden='true'>
              {LINES[count].preview}…
            </span>
          </button>
        </motion.div>
      )}
      {process.env.NODE_ENV !== 'production' && <DialRoot position='bottom-right' />}
    </div>
  );
}

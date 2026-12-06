'use client';

import { Children, cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { PillDial, RevealDialRoot, TypeDial, useRevealArrow } from './revealArrowKit';
import styles from './RevealIntro.module.scss';

const FALLBACK_WANIKANI_LEVEL = 5;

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
        <a href='https://www.instagram.com/notactualphotographer/'>@notactualphotographer</a>.
      </>
    ),
  },
  { preview: 'I have two', lead: 'I have two cats.', more: 'Tesla and Newton.' },
  { preview: 'I love to', lead: 'I love to cook and bake.', more: 'Been focusing on Shokupans lately.' },
  {
    preview: 'I am also',
    lead: 'I am also learning Japanese.',
    needs: 'level',
    more: ({ level }) => `My current WaniKani level is ${level ?? FALLBACK_WANIKANI_LEVEL}.`,
  },
  { preview: 'Still wanna', lead: 'Still wanna do this? Ok.', emphasis: true },
  {
    preview: 'I also work', lead: 'I also work out and run.',
    more: 'Healthy body, healthy mind.',
  },
  {
    preview: 'Last song',
    needs: 'track',
    lead: ({ track }) =>
      track ? (
        <>
          Last song I listened to was{' '}
          {track.url ? <a href={track.url}>{track.title}</a> : track.title} by {track.artist}.
        </>
      ) : (
        'Last song I listened to was X by Y.'
      ),
  },
];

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
    const isUnderlined = node.type === 'a' || node.props.className === styles.underline;
    const children = Children.toArray(node.props.children);
    const props = isUnderlined
      ? { className: [node.props.className, styles.splitUnderline].filter(Boolean).join(' ') }
      : undefined;
    return cloneElement(node, props, ...children.map((child) => splitWords(child, state, underlined || isUnderlined)));
  }
  return node;
}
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
const MORE_LABELS = ['Read more', 'More', 'Keep going', 'Mooore', 'Moooooore', 'Moar!', 'Moar!!', 'Moar!!!'];
const isPhone = () => window.matchMedia('(max-width: 640px)').matches;
const store = { count: null, track: null, level: null, requested: new Set() };
const LIVE = {
  track: { url: '/api/now-playing', pick: (data) => data?.track },
  level: { url: '/api/wanikani', pick: (data) => data?.level },
};
const PREFETCH_AHEAD = 2;
const EARLY_TAPS = `window.__revealTaps=0;document.addEventListener('click',function(e){if(!window.__revealReady&&e.target.closest&&e.target.closest('[aria-controls="intro-lines"]'))window.__revealTaps++},true);`;

export default function RevealIntro() {
  const [count, setCount] = useState(() => Math.min(store.count ?? 1, LINES.length));
  const [justRevealed, setJustRevealed] = useState(false);
  const [hovering, setHovering] = useState(false);

  const [skips, setSkips] = useState({});
  const done = count >= LINES.length;
  const reduceMotion = useReducedMotion();
  const [track, setTrack] = useState(() => store.track);
  const [level, setLevel] = useState(() => store.level);
  const [pending, setPending] = useState({});
  const live = { track, level };

  const [restored] = useState(() => count);

  const arrowRef = useRef(null);
  const playArrowRef = useRef(() => {});
  const arrow = useRevealArrow(playArrowRef);

  const pressedRef = useRef(false);
  const pressArrow = () => {
    if (isPhone()) return pressPlus();
    const el = arrowRef.current;
    if (!el || pressedRef.current) return;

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

  const pressPlus = () => {
    const el = buttonRef.current;
    if (!el || pressedRef.current) return;
    pressedRef.current = true;
    el.setAttribute('data-pressed', '');
    if (!reduceMotion) animate(el, { scale: 0.95 }, { duration: arrow.press, ease: 'easeOut' });
  };
  const releaseArrow = () => {
    if (isPhone()) {
      const el = buttonRef.current;
      if (!el || !pressedRef.current) return;
      pressedRef.current = false;
      el.removeAttribute('data-pressed');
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

  const pinBottomRef = useRef(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 640px)');
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const atBottom = () =>
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  useLayoutEffect(() => {
    if (isPhone()) window.scrollTo(0, document.documentElement.scrollHeight);
  }, []);
  useEffect(() => {
    window.__revealReady = true;
    const taps = window.__revealTaps || 0;
    window.__revealTaps = 0;
    if (!taps) return;
    pinBottomRef.current = isPhone();
    setCount((c) => Math.min(c + taps, LINES.length));
  }, []);
  useLayoutEffect(() => {
    if (!pinBottomRef.current) return;
    pinBottomRef.current = false;
    window.scrollTo(0, document.documentElement.scrollHeight);
  }, [count]);

  const buttonRef = useRef(null);
  const lastLineRef = useRef(null);
  const focusLastRef = useRef(false);
  useEffect(() => {
    if (!done || !focusLastRef.current) return;
    focusLastRef.current = false;
    lastLineRef.current?.focus();
  }, [done]);

  const listRef = useRef(null);
  const announceRef = useRef(null);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const index = announceRef.current;
    if (index == null) return;
    const key = LINES[index].needs;
    if (key && store.requested.has(key) && !store[key]) return;
    announceRef.current = null;
    if (document.activeElement === lastLineRef.current) return;
    const text = listRef.current?.children[index]?.textContent.trim() ?? '';
    setAnnouncement(`Line ${index + 1} of ${LINES.length}. ${text}`);
  }, [count, track, level, pending]);

  const reveal = () => {
    if (count >= LINES.length) return;
    focusLastRef.current = count + 1 >= LINES.length && document.activeElement === buttonRef.current;
    announceRef.current = count;
    pinBottomRef.current = isPhone() && atBottom();
    const previewShown = hovering && !justRevealed;
    const skip = previewShown ? LINES[count].preview.split(' ').length : 0;
    setSkips((prev) => ({ ...prev, [count]: skip }));
    setCount((c) => Math.min(c + 1, LINES.length));
    setJustRevealed(hovering);
  };

  const keyRef = useRef({});
  const focusButton = () => {
    const el = buttonRef.current;
    if (!el || document.activeElement === el) return;
    el.setAttribute('data-mouse-focus', '');
    el.focus({ preventScroll: true });
  };
  keyRef.current = { reveal, pressArrow, releaseArrow, focusButton };
  useEffect(() => {
    let held = false;
    const ignore = (event) => {
      const el = event.target;
      if (!(el instanceof Element) || el === document.body) return false;
      return Boolean(el.closest('input, textarea, select, a, button, [contenteditable]'));
    };
    const onKeyDown = (event) => {
      if (event.key === 'Tab') document.querySelector('[data-mouse-focus]')?.removeAttribute('data-mouse-focus');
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
      keyRef.current.focusButton();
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

      if (!key || i - count + 1 > PREFETCH_AHEAD || store.requested.has(key)) return;
      store.requested.add(key);
      setPending((prev) => ({ ...prev, [key]: true }));
      fetch(LIVE[key].url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const value = LIVE[key].pick(data);
          if (value) {
            store[key] = value;
            setters[key](value);
          } else store.requested.delete(key);
        })
        .catch(() => store.requested.delete(key))
        .finally(() => setPending((prev) => ({ ...prev, [key]: false })));
    });
  }, [count]);

  return (
    <div className={styles.intro}>
      <script dangerouslySetInnerHTML={{ __html: EARLY_TAPS }} />
      <ol
        id='intro-lines'
        role='list'
        className={styles.list}
        ref={listRef}
      >
        {LINES.slice(0, count).map((line, i) => (
          <li
            key={i}
            ref={i === LINES.length - 1 ? lastLineRef : undefined}
            tabIndex={i === LINES.length - 1 ? -1 : undefined}
            className={line.emphasis ? styles.emphasis : styles.line}
          >
            {i < restored ? <LineContent line={line} live={live} /> : <RevealedLine line={line} skip={skips[i] ?? 0} live={live} />}
          </li>
        ))}
      </ol>
      {!done && (

        <motion.div
          layout={!reduceMotion && !phone}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className={styles.revealRow}
          data-next-emphasis={LINES[count].emphasis || undefined}
        >
          <button
            ref={buttonRef}
            type='button'
            className={styles.reveal}
            onClick={reveal}
            onPointerDown={(event) => {
              event.currentTarget.setAttribute('data-mouse-focus', '');
              if (event.button === 0) pressArrow();
            }}
            onPointerUp={releaseArrow}
            onPointerCancel={releaseArrow}
            onKeyDown={(event) => (event.key === ' ' || event.key === 'Enter') && !event.repeat && pressArrow()}
            onKeyUp={releaseArrow}
            onBlur={(event) => {
              event.currentTarget.removeAttribute('data-mouse-focus');
              releaseArrow();
            }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setHovering(true)}
            onPointerLeave={(event) => {
              releaseArrow();
              if (event.pointerType !== 'mouse') return;
              setHovering(false);
              setJustRevealed(false);
            }}
            data-just-revealed={justRevealed || undefined}
            aria-controls='intro-lines'
            aria-label={MORE_LABELS[Math.min(count - 1, MORE_LABELS.length - 1)]}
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

            <span className={styles.more} aria-hidden='true'>
              <svg viewBox='0 0 14 14' width='14' height='14' fill='currentColor'>
                <path d='M7.613 12.023V1.971C7.613 1.643 7.339 1.356 7.006 1.356 6.672 1.356 6.391 1.643 6.391 1.971V12.023C6.391 12.352 6.672 12.639 7.006 12.639 7.339 12.639 7.613 12.352 7.613 12.023ZM1.98 7.613H12.032C12.36 7.613 12.64 7.331 12.64 6.997 12.64 6.664 12.36 6.382 12.032 6.382H1.98C1.645 6.382 1.365 6.664 1.365 6.997 1.365 7.331 1.645 7.613 1.98 7.613Z' />
              </svg>
              <span className={styles.moreLabel}>{MORE_LABELS[Math.min(count - 1, MORE_LABELS.length - 1)]}</span>
            </span>
            <span className={styles.preview} aria-hidden='true'>
              {LINES[count].preview}…
            </span>
          </button>
        </motion.div>
      )}
      <p className={styles.srOnly} role='status' aria-live='polite' aria-atomic='true'>
        {announcement}
      </p>
      <TypeDial />
      <PillDial />
      <RevealDialRoot />
    </div>
  );
}

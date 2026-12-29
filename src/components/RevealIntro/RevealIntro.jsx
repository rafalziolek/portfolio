'use client';

import { Children, cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FooterDial, PageDial, PillDial, RevealDialRoot, TypeDial, useRevealArrow } from './revealArrowKit';
import { EnterKeyIcon, PlusIcon, ReturnArrowIcon } from './icons';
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
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { count: null, track: null, level: null, requested: new Set(), attempts: {} };
const LIVE = {
  track: { url: '/api/now-playing', pick: (data) => data?.track },
  level: { url: '/api/wanikani', pick: (data) => data?.level },
};
const RETRY_AHEAD = 2;

export default function RevealIntro() {
  const [count, setCount] = useState(() => Math.min(store.count ?? 1, LINES.length));
  const [justRevealed, setJustRevealed] = useState(false);
  const [hovering, setHovering] = useState(false);

  const [skips, setSkips] = useState({});
  const done = count >= LINES.length;
  const [track, setTrack] = useState(() => store.track);
  const [level, setLevel] = useState(() => store.level);
  const [pending, setPending] = useState({});
  const live = { track, level };

  const [restored] = useState(() => count);

  const playArrowRef = useRef(() => {});
  const playTimerRef = useRef(null);
  const arrow = useRevealArrow(playArrowRef);

  const press = () => buttonRef.current?.setAttribute('data-pressed', '');
  const release = () => buttonRef.current?.removeAttribute('data-pressed');
  playArrowRef.current = () => {
    window.clearTimeout(playTimerRef.current);
    press();
    playTimerRef.current = window.setTimeout(release, arrow.press * 1000 + 60);
  };
  useEffect(() => () => window.clearTimeout(playTimerRef.current), []);

  const rowRef = useRef(null);
  const prevRowTopRef = useRef(null);
  const pinBottomRef = useRef(false);
  const clearFooterRef = useRef(false);
  const atBottom = () =>
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  useLayoutEffect(() => {
    if (isPhone()) window.scrollTo(0, document.documentElement.scrollHeight);
  }, []);
  useLayoutEffect(() => {
    if (pinBottomRef.current) {
      pinBottomRef.current = false;
      window.scrollTo(0, document.documentElement.scrollHeight);
      return;
    }
    const prevTop = prevRowTopRef.current;
    prevRowTopRef.current = null;
    const el = rowRef.current;
    if (clearFooterRef.current && el) {
      clearFooterRef.current = false;
      const footer = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
      const overlap = el.getBoundingClientRect().bottom - (window.innerHeight - footer);
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
    if (prevTop == null || !el) return;
    el.style.transition = 'none';
    el.style.transform = '';
    const dy = prevTop - el.getBoundingClientRect().top;
    if (!dy) {
      el.style.transition = '';
      return;
    }
    el.style.transform = `translateY(${dy}px)`;
    el.getBoundingClientRect();
    el.style.transition = 'transform var(--portfolio-duration-move) var(--portfolio-ease-standard)';
    el.style.transform = '';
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
  const deferredAnnounceRef = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const index = announceRef.current;
    if (index == null) return;
    const key = LINES[index].needs;
    if (key && store.requested.has(key) && !store[key]) {
      deferredAnnounceRef.current = true;
      return;
    }
    const wasDeferred = deferredAnnounceRef.current;
    announceRef.current = null;
    deferredAnnounceRef.current = false;
    if (!wasDeferred && document.activeElement === lastLineRef.current) return;
    const text = listRef.current?.children[index]?.textContent.trim() ?? '';
    setAnnouncement(`Line ${index + 1} of ${LINES.length}. ${text}`);
  }, [count, track, level, pending]);

  const reveal = () => {
    if (count >= LINES.length) return;
    focusLastRef.current = count + 1 >= LINES.length && document.activeElement === buttonRef.current;
    announceRef.current = count;
    deferredAnnounceRef.current = false;
    const phone = isPhone();
    pinBottomRef.current = phone && atBottom();
    clearFooterRef.current = !phone;
    prevRowTopRef.current =
      !phone && !prefersReducedMotion()
        ? rowRef.current?.getBoundingClientRect().top ?? null
        : null;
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
  keyRef.current = { reveal, press, release, focusButton };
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
      keyRef.current.press();
    };
    const onKeyUp = (event) => {
      if (event.key !== 'Enter' || !held) return;
      held = false;
      keyRef.current.release();
      keyRef.current.focusButton();
      keyRef.current.reveal();
    };
    const onBlur = () => {
      if (!held) return;
      held = false;
      keyRef.current.release();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    Object.assign(store, { count, track, level });
  }, [count, track, level]);

  useEffect(() => {
    const setters = { track: setTrack, level: setLevel };
    LINES.forEach((line, i) => {
      const key = line.needs;
      if (!key || store.requested.has(key)) return;
      const attempts = store.attempts[key] ?? 0;
      if (attempts >= 2 || (attempts === 1 && i - count + 1 > RETRY_AHEAD)) return;
      store.attempts[key] = attempts + 1;
      store.requested.add(key);
      setPending((prev) => ({ ...prev, [key]: true }));
      fetch(LIVE[key].url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const value = LIVE[key].pick(data);
          if (value) {
            store[key] = value;
            setters[key](value);
          } else if (data?.reason !== 'not-configured') {
            store.requested.delete(key);
          }
        })
        .catch(() => store.requested.delete(key))
        .finally(() => setPending((prev) => ({ ...prev, [key]: false })));
    });
  }, [count]);

  const label = MORE_LABELS[Math.min(count - 1, MORE_LABELS.length - 1)];

  return (
    <div className={styles.intro}>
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
        <div
          ref={rowRef}
          className={styles.revealRow}
          data-next-emphasis={LINES[count].emphasis || undefined}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === 'transform') {
              event.currentTarget.style.transition = '';
            }
          }}
        >
          <button
            ref={buttonRef}
            type='button'
            className={styles.reveal}
            onClick={reveal}
            onPointerDown={(event) => {
              event.currentTarget.setAttribute('data-mouse-focus', '');
              if (event.button === 0) press();
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onKeyDown={(event) =>
              (event.key === ' ' || event.key === 'Enter') &&
              !event.repeat &&
              !event.metaKey &&
              !event.ctrlKey &&
              !event.altKey &&
              press()
            }
            onKeyUp={release}
            onBlur={(event) => {
              event.currentTarget.removeAttribute('data-mouse-focus');
              release();
            }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setHovering(true)}
            onPointerLeave={(event) => {
              release();
              if (event.pointerType !== 'mouse') return;
              setHovering(false);
              setJustRevealed(false);
            }}
            data-just-revealed={justRevealed || undefined}
            aria-controls='intro-lines'
            aria-label={label}
          >
            <span className={styles.dot} data-icon={arrow.icon} aria-hidden='true'>
              {arrow.icon === 'enter' ? (
                <EnterKeyIcon
                  className={styles.enterKey}
                  animation={arrow.animation}
                  style={{ '--period': `${arrow.period}s`, '--min-opacity': arrow.minOpacity }}
                />
              ) : (
                <ReturnArrowIcon />
              )}
            </span>

            <span className={styles.more} aria-hidden='true'>
              <PlusIcon />
              <span className={styles.moreLabel}>{label}</span>
            </span>
            <span className={styles.preview} aria-hidden='true'>
              {LINES[count].preview}…
            </span>
          </button>
        </div>
      )}
      <p className={styles.srOnly} role='status' aria-live='polite' aria-atomic='true'>
        {announcement}
      </p>
      <TypeDial />
      <PillDial />
      <PageDial />
      <FooterDial />
      <RevealDialRoot />
    </div>
  );
}

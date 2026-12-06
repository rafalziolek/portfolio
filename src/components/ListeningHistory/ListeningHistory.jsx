'use client';

// Ported from the Apple Music version on `update-portfolio-design-v1`, now fed
// by Spotify's recently-played history (/api/listening-history). Scroll, wheel
// or tap a title to move through time; the newest play sits at the bottom.
import Image from 'next/image';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './ListeningHistory.module.scss';

const coverTransition = { type: 'spring', stiffness: 280, damping: 30, mass: 1 };
const trackScrollStep = 96;
const rowHeight = 52;
const historyPrefetchTrackCount = 90;
const fallbackColor = '#6e74de';
const coverColorCache = new Map();

function formatPlayedAt(value) {
  if (!value) return null;
  const elapsedSeconds = (new Date(value).getTime() - Date.now()) / 1000;
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const units = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  for (const [unit, seconds] of units) {
    if (Math.abs(elapsedSeconds) >= seconds) {
      return formatter.format(Math.round(elapsedSeconds / seconds), unit);
    }
  }
  return 'Just now';
}

async function requestListeningHistory(before = null) {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  const response = await fetch(`/api/listening-history${query}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Listening history is unavailable');

  const payload = await response.json();
  return {
    tracks: payload.tracks.map((track, index) => ({
      ...track,
      historyKey: `${before ?? 'latest'}:${index}:${track.id}`,
      playedAtLabel: formatPlayedAt(track.playedAt),
    })),
    nextBefore: payload.nextBefore,
  };
}

// Picks a saturated, not-too-bright colour from the cover for the active row.
function extractCoverColor(src) {
  const cached = coverColorCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';

    image.onload = () => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return reject(new Error('Canvas is unavailable'));

      canvas.width = 32;
      canvas.height = 32;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const buckets = new Map();

      for (let offset = 0; offset < pixels.length; offset += 4) {
        const red = pixels[offset];
        const green = pixels[offset + 1];
        const blue = pixels[offset + 2];
        const alpha = pixels[offset + 3];
        const max = Math.max(red, green, blue);
        const min = Math.min(red, green, blue);
        const lightness = (max + min) / 510;
        if (alpha < 128 || lightness < 0.12 || lightness > 0.9) continue;

        const saturation = max === 0 ? 0 : (max - min) / max;
        const key = `${red >> 5}-${green >> 5}-${blue >> 5}`;
        const bucket = buckets.get(key) ?? { red: 0, green: 0, blue: 0, count: 0, score: 0 };
        bucket.red += red;
        bucket.green += green;
        bucket.blue += blue;
        bucket.count += 1;
        bucket.score += 1 + saturation * 3;
        buckets.set(key, bucket);
      }

      const dominant = [...buckets.values()].sort((a, b) => b.score - a.score)[0];
      if (!dominant) return resolve(fallbackColor);

      let red = dominant.red / dominant.count;
      let green = dominant.green / dominant.count;
      let blue = dominant.blue / dominant.count;
      const luminance = red * 0.299 + green * 0.587 + blue * 0.114;
      const scale = luminance > 160 ? 160 / luminance : 1;
      red = Math.round(red * scale);
      green = Math.round(green * scale);
      blue = Math.round(blue * scale);

      const color = `rgb(${red}, ${green}, ${blue})`;
      coverColorCache.set(src, color);
      resolve(color);
    };

    image.onerror = reject;
    image.src = src;
  });
}

function AlbumCover({ reduceMotion, track }) {
  const [displayedTrack, setDisplayedTrack] = useState(track);
  const requestedCoverRef = useRef(track.cover);
  requestedCoverRef.current = track.cover;
  const artworkTracks =
    displayedTrack.cover === track.cover ? [displayedTrack] : [displayedTrack, track];

  return (
    <div className={styles.cover}>
      <AnimatePresence initial={false}>
        {artworkTracks.map((artwork) => (
          <motion.div
            className={styles.coverLayer}
            key={artwork.cover}
            aria-hidden={artwork.cover !== displayedTrack.cover || undefined}
            initial={reduceMotion ? false : { opacity: 0, filter: 'blur(2px)' }}
            animate={{
              opacity: artwork.cover === displayedTrack.cover ? 1 : 0,
              filter: 'blur(0px)',
            }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, filter: 'blur(2px)' }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.19, 1, 0.22, 1] }}
          >
            <Image
              className={styles.coverImage}
              src={artwork.cover}
              alt={`${artwork.title} album artwork`}
              fill
              priority
              sizes='(max-width: 768px) 180px, 234px'
              onLoadingComplete={() => {
                if (requestedCoverRef.current === artwork.cover) setDisplayedTrack(artwork);
              }}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function HistoryTrack({ active, activeColor, index, onSelect, timelinePosition, track }) {
  const y = useTransform(timelinePosition, (position) => (track.historyPosition - position) * rowHeight);
  const transform = useMotionTemplate`translate3d(0, ${y}px, 0)`;
  const content = (
    <>
      <span className={styles.trackTitle}>{track.title}</span>
      <span className={styles.trackMeta}>
        {track.artist}
        {active && track.playedAtLabel ? `, ${track.playedAtLabel}` : ''}
      </span>
    </>
  );

  return (
    <motion.div className={styles.trackRow} style={{ transform }}>
      <div className={styles.trackPill} style={{ backgroundColor: active ? activeColor : undefined }}>
        {active && track.url ? (
          <a className={styles.trackItem} href={track.url} target='_blank' rel='noreferrer' aria-current='true'>
            {content}
          </a>
        ) : (
          <button className={styles.trackItem} type='button' onClick={() => onSelect(index)}>
            {content}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function History({ hasMore, loadingMore, loadError, onLoadMore, scrollRef, touchScrollingRef, tracks }) {
  const reduceMotion = useReducedMotion();
  const firstHistoryPosition = tracks[0].historyPosition;
  const lastHistoryPosition = tracks.at(-1).historyPosition;
  const [activePosition, setActivePosition] = useState(lastHistoryPosition);
  const [activeColor, setActiveColor] = useState(fallbackColor);
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollAnimationRef = useRef(null);
  const scrollIdleTimerRef = useRef(null);
  const safeActiveIndex = Math.max(
    0,
    Math.min(Math.round(activePosition - firstHistoryPosition), tracks.length - 1)
  );
  const timelinePosition = useMotionValue(lastHistoryPosition);
  // Overscan for fractional scrolling and the lower mobile list centre.
  const visibleRadius = Math.ceil(viewportHeight / (2 * rowHeight)) + 4;
  const visibleStart = Math.max(0, safeActiveIndex - visibleRadius);
  const visibleEnd = Math.min(tracks.length, safeActiveIndex + visibleRadius + 1);

  useEffect(() => {
    if (hasMore && !loadingMore && !loadError && safeActiveIndex < historyPrefetchTrackCount) {
      onLoadMore();
    }
  }, [loadError, hasMore, loadingMore, onLoadMore, safeActiveIndex]);

  const stopScrollAnimation = useCallback(() => {
    window.clearTimeout(scrollIdleTimerRef.current);
    scrollAnimationRef.current?.stop();
    scrollAnimationRef.current = null;
  }, []);

  const scrollToPosition = useCallback(
    (top) => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      stopScrollAnimation();
      if (reduceMotion) {
        scroller.scrollTop = top;
        return;
      }
      // Native smooth scrolling rebases its destination when reversed content
      // grows, so animate the stable, newest-relative coordinate instead.
      scrollAnimationRef.current = animate(scroller.scrollTop, top, {
        duration: 0.32,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (position) => {
          scroller.scrollTop = position;
        },
        onComplete: () => {
          scrollAnimationRef.current = null;
        },
      });
    },
    [reduceMotion, scrollRef, stopScrollAnimation]
  );

  // Snap to the nearest track once scrolling settles; keep wheel momentum.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return undefined;

    let touching = false;
    let touchMoved = false;
    const hasScrollEnd = 'onscrollend' in scroller;
    const settle = () => {
      if (touching || (hasScrollEnd && touchScrollingRef.current)) return;
      touchScrollingRef.current = false;
      if (scrollAnimationRef.current) return;
      const top = Math.round(scroller.scrollTop / trackScrollStep) * trackScrollStep;
      if (Math.abs(scroller.scrollTop - top) > 0.5) scrollToPosition(top);
    };
    const scheduleSettle = () => {
      window.clearTimeout(scrollIdleTimerRef.current);
      scrollIdleTimerRef.current = window.setTimeout(settle, 150);
    };
    const handleNativeScroll = () => {
      if (touchScrollingRef.current) touchMoved = true;
      scheduleSettle();
    };
    const handleScrollEnd = () => {
      if (!touching) touchScrollingRef.current = false;
      scheduleSettle();
    };
    const handleTouchStart = () => {
      touching = true;
      touchMoved = false;
      touchScrollingRef.current = true;
      stopScrollAnimation();
    };
    const handleTouchEnd = (event) => {
      touching = event.touches.length > 0;
      if (!touching && !touchMoved) touchScrollingRef.current = false;
      scheduleSettle();
    };
    const lineHeight = parseFloat(window.getComputedStyle(scroller).lineHeight) || 16;
    const handleWheel = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
      stopScrollAnimation();
      event.preventDefault();
      const unit = event.deltaMode === 1 ? lineHeight : event.deltaMode === 2 ? scroller.clientHeight : 1;
      scroller.scrollTop += event.deltaY * unit;
    };
    scroller.addEventListener('scroll', handleNativeScroll, { passive: true });
    scroller.addEventListener('scrollend', handleScrollEnd, { passive: true });
    scroller.addEventListener('wheel', handleWheel, { passive: false });
    scroller.addEventListener('touchstart', handleTouchStart, { passive: true });
    scroller.addEventListener('touchend', handleTouchEnd, { passive: true });
    scroller.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    scroller.addEventListener('pointerdown', stopScrollAnimation, { passive: true });
    scroller.addEventListener('keydown', stopScrollAnimation);
    return () => {
      stopScrollAnimation();
      touchScrollingRef.current = false;
      scroller.removeEventListener('scroll', handleNativeScroll);
      scroller.removeEventListener('scrollend', handleScrollEnd);
      scroller.removeEventListener('wheel', handleWheel);
      scroller.removeEventListener('touchstart', handleTouchStart);
      scroller.removeEventListener('touchend', handleTouchEnd);
      scroller.removeEventListener('touchcancel', handleTouchEnd);
      scroller.removeEventListener('pointerdown', stopScrollAnimation);
      scroller.removeEventListener('keydown', stopScrollAnimation);
    };
  }, [scrollRef, scrollToPosition, stopScrollAnimation, touchScrollingRef]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return undefined;
    const updateHeight = () => setViewportHeight(scroller.clientHeight);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scrollRef]);

  // Map scroll distance (0 at the newest track, negative going back in time
  // because the container is reversed) onto a fractional track position.
  const syncTimeline = useCallback(
    (scroller) => {
      timelinePosition.set(
        Math.max(
          firstHistoryPosition,
          Math.min(lastHistoryPosition, lastHistoryPosition + scroller.scrollTop / trackScrollStep)
        )
      );
    },
    [firstHistoryPosition, lastHistoryPosition, timelinePosition]
  );

  useMotionValueEvent(timelinePosition, 'change', (position) => {
    setActivePosition(Math.round(position));
  });

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    // The reversed container grows upward; the newest track stays at scrollTop = 0.
    scroller.scrollTop = 0;
    timelinePosition.set(lastHistoryPosition);
    setActivePosition(lastHistoryPosition);
  }, [lastHistoryPosition, scrollRef, timelinePosition]);

  useEffect(() => {
    let cancelled = false;
    extractCoverColor(tracks[safeActiveIndex].cover)
      .then((color) => !cancelled && setActiveColor(color))
      .catch(() => !cancelled && setActiveColor(fallbackColor));
    return () => {
      cancelled = true;
    };
  }, [safeActiveIndex, tracks]);

  const scrollToTrack = (index) =>
    scrollToPosition((tracks[index].historyPosition - lastHistoryPosition) * trackScrollStep);

  const handleScroll = (event) => {
    const scroller = event.currentTarget;
    syncTimeline(scroller);
    const distanceToOldest = scroller.scrollHeight - scroller.clientHeight + scroller.scrollTop;
    if (hasMore && !loadingMore && distanceToOldest <= trackScrollStep * historyPrefetchTrackCount) {
      onLoadMore();
    }
  };

  return (
    <main ref={scrollRef} className={styles.scroller} aria-label='Listening history' onScroll={handleScroll}>
      <h1 className={styles.srOnly}>Listening history</h1>
      <div
        className={styles.track}
        style={{ height: `calc(100svh + ${(tracks.length - 1) * trackScrollStep}px)` }}
      >
        <div className={styles.stage}>
          <AlbumCover reduceMotion={reduceMotion} track={tracks[safeActiveIndex]} />
          <div className={styles.list}>
            {tracks.slice(visibleStart, visibleEnd).map((track, offset) => (
              <HistoryTrack
                active={safeActiveIndex === visibleStart + offset}
                activeColor={activeColor}
                index={visibleStart + offset}
                key={track.historyKey}
                onSelect={scrollToTrack}
                timelinePosition={timelinePosition}
                track={track}
              />
            ))}
          </div>
          {loadingMore && safeActiveIndex === 0 && (
            <p className={styles.status} role='status'>
              Loading older tracks…
            </p>
          )}
          {loadError && <p className={styles.status}>{loadError}</p>}
        </div>
      </div>
    </main>
  );
}

function Loading({ loading }) {
  const reduceMotion = useReducedMotion();
  return (
    <main className={styles.loading} aria-busy={loading} aria-label='Loading listening history'>
      <div className={styles.loadingPill}>
        <span>{loading ? 'Loading listening history' : 'Listening history unavailable'}</span>
        {loading && (
          <motion.span
            className={styles.loadingBar}
            aria-hidden='true'
            animate={reduceMotion ? undefined : { scaleX: [0.15, 1, 0.15] }}
            transition={{ duration: 1.2, ease: 'easeInOut', repeat: Infinity }}
          />
        )}
      </div>
    </main>
  );
}

export default function ListeningHistory() {
  const loadingMoreRef = useRef(false);
  const scrollRef = useRef(null);
  const touchScrollingRef = useRef(false);
  const [tracks, setTracks] = useState([]);
  const [nextBefore, setNextBefore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    requestListeningHistory()
      .then((page) => {
        setTracks(page.tracks.map((track, index) => ({ ...track, historyPosition: index })));
        setNextBefore(page.nextBefore);
      })
      .catch(() => setTracks([]))
      .finally(() => setLoading(false));
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextBefore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const page = await requestListeningHistory(nextBefore);
      if (page.tracks.length > 0) {
        const scroller = scrollRef.current;
        if (
          scroller &&
          (touchScrollingRef.current || scroller.scrollTop <= scroller.clientHeight - scroller.scrollHeight + 1)
        ) {
          // At the loaded boundary, ongoing wheel or touch momentum must not
          // immediately consume the arriving page. Wait until the gesture ends.
          await new Promise((resolve) => {
            let idleTimer;
            const events = ['wheel', 'touchmove', 'scroll', 'keydown'];
            const finish = () => {
              if (touchScrollingRef.current) {
                idleTimer = window.setTimeout(finish, 150);
                return;
              }
              for (const event of events) scroller.removeEventListener(event, waitForIdle);
              resolve();
            };
            const waitForIdle = () => {
              window.clearTimeout(idleTimer);
              idleTimer = window.setTimeout(finish, 150);
            };
            for (const event of events) scroller.addEventListener(event, waitForIdle, { passive: true });
            waitForIdle();
          });
        }

        setTracks((current) => {
          const first = current[0]?.historyPosition ?? 0;
          const older = page.tracks.map((track, index) => ({
            ...track,
            historyPosition: first - page.tracks.length + index,
          }));
          return [...older, ...current];
        });
      }
      setNextBefore(page.nextBefore);
      setLoadError(null);
    } catch {
      setLoadError('Older history is unavailable');
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [nextBefore]);

  if (loading || tracks.length === 0) return <Loading loading={loading} />;

  return (
    <History
      hasMore={Boolean(nextBefore)}
      loadError={loadError}
      loadingMore={loadingMore}
      onLoadMore={loadMore}
      scrollRef={scrollRef}
      touchScrollingRef={touchScrollingRef}
      tracks={tracks}
    />
  );
}

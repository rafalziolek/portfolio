'use client';

// Ported from the Apple Music version on `update-portfolio-design-v1`, now fed
// by Spotify's recently-played history (/api/listening-history). Scroll, wheel
// or tap a title to move through time; the newest play sits at the bottom.
import Image from 'next/image';
import {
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

const trackScrollStep = 96;
const rowHeight = 36;
const historyPrefetchTrackCount = 90;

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
      // Sentence case: "Yesterday", "Last week", "3 hours ago".
      const label = formatter.format(Math.round(elapsedSeconds / seconds), unit);
      return label.charAt(0).toUpperCase() + label.slice(1);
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

// Time Machine-style cover stack. Each play gets its own cover at a depth
// equal to how far it is from where you are in time (d = position - track):
// older plays wait behind, smaller and fainter, stepping up and away; newer
// plays have already flown past the viewer. Scrolling into the past pulls the
// stack towards you: the current cover grows and fades out past the viewer
// while the one behind it comes forward into place. Scrolling forward does the
// reverse. Each play has its own cover, so the step plays even when two plays
// share the same artwork.
const STACK_BEHIND = 4; // older covers shown receding behind the current one
const STACK_AHEAD = 1; // newer covers kept around to fly in from the front

function stackStyle(depth) {
  if (depth >= 0) {
    // Behind: shrink, rise and fade with distance.
    return {
      scale: Math.max(0.5, 1 - depth * 0.09),
      y: -depth * 30,
      opacity: Math.max(0, 1 - depth * (1 / (STACK_BEHIND + 0.5))),
    };
  }
  // In front: grow towards the viewer, drop a little and vanish quickly.
  const ahead = -depth;
  return { scale: 1 + ahead * 0.45, y: ahead * 40, opacity: Math.max(0, 1 - ahead * 1.25) };
}

function StackCover({ timelinePosition, track }) {
  const depth = useTransform(timelinePosition, (position) => position - track.historyPosition);
  const scale = useTransform(depth, (d) => stackStyle(d).scale);
  const y = useTransform(depth, (d) => stackStyle(d).y);
  const opacity = useTransform(depth, (d) => stackStyle(d).opacity);
  const visibility = useTransform(opacity, (o) => (o <= 0.01 ? 'hidden' : 'visible'));

  return (
    <motion.div
      className={styles.coverLayer}
      style={{ scale, y, opacity, visibility, zIndex: Math.round(track.historyPosition) + 100000 }}
    >
      <Image
        className={styles.coverImage}
        src={track.cover}
        alt={`${track.title} album artwork`}
        fill
        priority
        sizes='(max-width: 768px) 180px, 234px'
      />
    </motion.div>
  );
}

// The covers don't follow the scroll frame by frame. Each time the active
// play changes, the stack runs one fixed-length step to it, straight away.
// If you've moved more than one play (fast scrolling, or a change arriving
// mid-step), it starts one play short of the new one and steps from there, so
// the artwork is always one clean move to where you are, never a backlog.
const COVER_STEP = { duration: 0.45, ease: [0.32, 0.72, 0, 1] };

function CoverStack({ activeIndex, reduceMotion, tracks }) {
  const target = tracks[activeIndex].historyPosition;
  const coverPosition = useMotionValue(target);

  useEffect(() => {
    if (reduceMotion) {
      coverPosition.jump(target);
      return undefined;
    }
    const from = coverPosition.get();
    if (from === target) return undefined;
    const direction = Math.sign(target - from);
    if (Math.abs(target - from) > 1) coverPosition.jump(target - direction);
    const controls = animate(coverPosition, target, COVER_STEP);
    return () => controls.stop();
  }, [coverPosition, reduceMotion, target]);

  if (reduceMotion) {
    const track = tracks[activeIndex];
    return (
      <div className={styles.cover}>
        <div className={styles.coverLayer}>
          <Image
            className={styles.coverImage}
            src={track.cover}
            alt={`${track.title} album artwork`}
            fill
            priority
            sizes='(max-width: 768px) 180px, 234px'
          />
        </div>
      </div>
    );
  }

  const start = Math.max(0, activeIndex - STACK_BEHIND - 1);
  const end = Math.min(tracks.length, activeIndex + STACK_AHEAD + 1);
  return (
    <div className={styles.cover}>
      {tracks.slice(start, end).map((track) => (
        <StackCover key={track.historyKey} timelinePosition={coverPosition} track={track} />
      ))}
    </div>
  );
}

function HistoryTrack({ active, index, onSelect, timelinePosition, track }) {
  const y = useTransform(timelinePosition, (position) => (track.historyPosition - position) * rowHeight);
  const transform = useMotionTemplate`translate3d(0, ${y}px, 0)`;
  const content = (
    <>
      <span className={styles.trackTitle}>{track.title}</span>
      <span className={styles.trackMeta}>
        by {track.artist}
      </span>
    </>
  );

  return (
    <motion.div className={styles.trackRow} style={{ transform }}>
      {active && track.url ? (
        <a className={styles.trackItem} href={track.url} target='_blank' rel='noreferrer' aria-current='true'>
          {content}
        </a>
      ) : (
        <button className={styles.trackItem} type='button' onClick={() => onSelect(index)}>
          {content}
        </button>
      )}
    </motion.div>
  );
}

function History({ hasMore, loadingMore, loadError, onLoadMore, scrollRef, touchScrollingRef, tracks }) {
  const reduceMotion = useReducedMotion();
  const firstHistoryPosition = tracks[0].historyPosition;
  const lastHistoryPosition = tracks.at(-1).historyPosition;
  const [activePosition, setActivePosition] = useState(lastHistoryPosition);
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
            <div
        className={styles.track}
        style={{ height: `calc(100svh + ${(tracks.length - 1) * trackScrollStep}px)` }}
      >
        <div className={styles.stage}>
          {tracks[safeActiveIndex].playedAtLabel && (
            <p className={styles.playedAt}>{tracks[safeActiveIndex].playedAtLabel}</p>
          )}
          <CoverStack activeIndex={safeActiveIndex} reduceMotion={reduceMotion} tracks={tracks} />
          <div className={styles.list}>
            {tracks.slice(visibleStart, visibleEnd).map((track, offset) => (
              <HistoryTrack
                active={safeActiveIndex === visibleStart + offset}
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
      <motion.p
        className={styles.loadingText}
        animate={loading && !reduceMotion ? { opacity: [0.4, 1, 0.4] } : undefined}
        transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
      >
        {loading ? 'Loading listening history…' : 'Listening history unavailable.'}
      </motion.p>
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

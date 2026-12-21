'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FxKind } from './types';

type Options = {
  count: number;
  /** Milliseconds each slide stays on screen. */
  interval: number;
  /** Autoplay may run (in view, tab visible, not hovered/focused/dragged). */
  canRun: boolean;
  /** Initial play/pause preference. */
  autoplay: boolean;
};

const SETTLE_MS = 1300; // a little longer than the reveal transition

/**
 * Slide state + autoplay timer.
 * - Autoplay pauses (and later resumes with the remaining time) whenever
 *   `canRun` is false or the user has pressed pause.
 * - Manual navigation resets the timer for the new slide.
 */
export function useFestiveCarousel({ count, interval, canRun, autoplay }: Options) {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [settled, setSettled] = useState(true);
  const [playing, setPlaying] = useState(autoplay);
  const [fx, setFx] = useState<{ kind: FxKind; key: number }>({ kind: null, key: 0 });

  const indexRef = useRef(0);
  const remaining = useRef(interval);
  const startedAt = useRef(0);
  const settleTimer = useRef<number | undefined>(undefined);

  const goTo = useCallback(
    (target: number) => {
      const next = ((target % count) + count) % count;
      const current = indexRef.current;
      if (next === current) return;

      indexRef.current = next;
      remaining.current = interval;

      window.clearTimeout(settleTimer.current);
      setPrev(current);
      setSettled(false);
      setIndex(next);
      settleTimer.current = window.setTimeout(() => setSettled(true), SETTLE_MS);

      const kind: FxKind =
        next > current ? (next === 1 ? 'ring' : next === 2 ? 'sweep' : null) : null;
      setFx((f) => ({ kind, key: f.key + 1 }));
    },
    [count, interval],
  );

  const next = useCallback(() => goTo(indexRef.current + 1), [goTo]);
  const previous = useCallback(() => goTo(indexRef.current - 1), [goTo]);

  const running = playing && canRun;

  useEffect(() => {
    if (!running) return;
    const myIndex = index;
    startedAt.current = performance.now();
    const id = window.setTimeout(next, Math.max(0, remaining.current));
    return () => {
      window.clearTimeout(id);
      // Remember how much time is left, unless the slide already changed.
      if (indexRef.current === myIndex) {
        remaining.current = Math.max(
          0,
          remaining.current - (performance.now() - startedAt.current),
        );
      }
    };
  }, [running, index, next]);

  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  return {
    index,
    prev,
    settled,
    playing,
    running,
    fx,
    goTo,
    next,
    previous,
    setPlaying,
  };
}

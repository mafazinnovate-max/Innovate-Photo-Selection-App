'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Layered depth effect driven by pointer (mouse) and scroll.
 * Layers opt in with `data-depth="<number>"` (in design units; bigger = nearer).
 * `data-ymode="down"` stops a layer lifting off its bottom edge.
 * Transforms are written straight to the layers (no inherited CSS variables),
 * inside one rAF per frame, and only while the section is on screen.
 */
export function useParallax(
  stageRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enabled) return;

    const layers = Array.from(stage.querySelectorAll<HTMLElement>('[data-depth]'));
    if (!layers.length) return;

    let px = 0;
    let py = 0;
    let raf = 0;

    const apply = () => {
      raf = 0;
      const rect = stage.getBoundingClientRect();
      const mobile = window.matchMedia('(max-width: 639px)').matches;
      // 1 design unit in px: the stage is 480u (desktop) / 440u (mobile) tall.
      const unit = rect.height / (mobile ? 440 : 480);
      const vh = window.innerHeight || 1;
      const t = Math.max(
        -1,
        Math.min(1, (rect.top + rect.height / 2 - vh / 2) / (vh / 2 + rect.height / 2)),
      );
      for (const el of layers) {
        const d = Number(el.dataset.depth) || 0;
        const x = -px * d * unit * 0.6;
        let y = -py * d * unit * 0.6 + t * d * unit * 0.9;
        if (el.dataset.ymode === 'down') y = Math.max(0, y);
        el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width - 0.5) * 2;
      py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      schedule();
    };
    const onLeave = () => {
      px = 0;
      py = 0;
      schedule();
    };

    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();

    return () => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
      for (const el of layers) el.style.transform = '';
    };
  }, [stageRef, enabled]);
}

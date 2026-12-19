'use client';

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChristmasSlide } from './ChristmasSlide';
import { NewYearSlide } from './NewYearSlide';
import { PongalSlide } from './PongalSlide';
import { SlideControls } from './SlideControls';
import type { CSSVars, SlideProps, SlideState } from './types';
import { useFestiveCarousel } from './useFestiveCarousel';
import { useInView } from './useInView';
import { useMediaQuery } from './useMediaQuery';
import { useParallax } from './useParallax';
import './festive-offers.css';

export type FestiveOffersProps = {
  /** Anchor id for the section. */
  id?: string;
  /** Where the "Get Started" buttons go. Defaults to the pricing anchor. */
  ctaHref?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  /** Milliseconds per slide. */
  interval?: number;
  /** Public URL folder that holds the festive images (two trees + Pongal photo). */
  assetBase?: string;
  /** Optional small print under each CTA. Nothing is shown when omitted. */
  terms?: string;
  /** Start with autoplay on (ignored when the visitor prefers reduced motion). */
  autoplay?: boolean;
  className?: string;
};

const TOTAL = 3;
const SWIPE_PX = 48;

export default function FestiveOffers({
  id = 'festive-offers',
  ctaHref = '#pricing',
  ctaLabel = 'Get Started',
  onCtaClick,
  interval = 8000,
  assetBase = '/festive-offers',
  terms,
  autoplay = true,
  className,
}: FestiveOffersProps) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { inView, seen, visible } = useInView(rootRef, 0.25);

  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dragging, setDragging] = useState(false);

  const live = inView && visible;
  const { index, prev, settled, playing, running, fx, goTo, next, previous, setPlaying } =
    useFestiveCarousel({
      count: TOTAL,
      interval,
      canRun: live && !hover && !focus && !dragging,
      autoplay,
    });

  // Visitors who prefer reduced motion get no automatic movement by default.
  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced, setPlaying]);

  useParallax(stageRef, inView && !reduced);

  /* ---- swipe (touch / pen / mouse drag) ---- */
  const gesture = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);

  const onPointerDown = (e: ReactPointerEvent) => {
    if ((e.target as Element).closest('a,button')) return;
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.moved) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      g.moved = true;
      setDragging(true);
    }
  };
  const endGesture = (e: ReactPointerEvent, commit: boolean) => {
    const g = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (!g || !g.moved || !commit) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) >= SWIPE_PX) (dx < 0 ? next : previous)();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      previous();
    }
  };

  const stateFor = (i: number): SlideState => ({
    active: i === index,
    leaving: i === prev && !settled,
    revealed: i === 0 || index >= i,
  });
  const cls = (s: SlideState) =>
    `fo-slide${s.active ? ' is-active' : ''}${s.leaving ? ' is-leaving' : ''}${
      s.revealed ? ' is-revealed' : ''
    }`;

  const common = { total: TOTAL, ctaHref, ctaLabel, onCtaClick, terms } satisfies Omit<
    SlideProps,
    'state' | 'position'
  >;
  const s0 = stateFor(0);
  const s1 = stateFor(1);
  const s2 = stateFor(2);

  const rootStyle: CSSVars = { '--fo-tree': `url(${assetBase}/christmas-tree-gold.webp)`, '--fo-int': `${interval}ms` };

  return (
    <section
      ref={rootRef}
      id={id}
      className={`fo${className ? ` ${className}` : ''}`}
      style={rootStyle}
      aria-roledescription="carousel"
      aria-label="Festive offers"
      data-js="true"
      data-inview={seen}
      data-live={live}
      data-running={running}
      data-playing={playing}
      onKeyDown={onKeyDown}
    >
      <noscript>
        <style>{'.fo[data-js] .fo-frame{opacity:1!important;transform:none!important}'}</style>
      </noscript>

      <h2 className="fo-sr">Festive offers: 25% flat</h2>

      <div className="fo-frame">
        <div
          ref={stageRef}
          className="fo-stage"
          aria-live={running ? 'off' : 'polite'}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endGesture(e, true)}
          onPointerCancel={(e) => endGesture(e, false)}
          onFocus={(e) => e.target.matches(':focus-visible') && setFocus(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false);
          }}
        >
          <ChristmasSlide {...common} position={1} state={s0} slideClass={cls(s0)} assetBase={assetBase} />
          <NewYearSlide {...common} position={2} state={s1} slideClass={cls(s1)} />
          <PongalSlide {...common} position={3} state={s2} slideClass={cls(s2)} assetBase={assetBase} />

          {fx.kind === 'ring' && (
            <>
              <span key={`r${fx.key}`} className="fo-ring" aria-hidden="true" />
              <span key={`f${fx.key}`} className="fo-flash" aria-hidden="true" />
            </>
          )}
          {fx.kind === 'sweep' && <span key={`s${fx.key}`} className="fo-sweep" aria-hidden="true" />}

          <SlideControls
            index={index}
            playing={playing}
            onSelect={goTo}
            onPrev={previous}
            onNext={next}
            onTogglePlay={() => setPlaying((p) => !p)}
          />
        </div>
      </div>
    </section>
  );
}

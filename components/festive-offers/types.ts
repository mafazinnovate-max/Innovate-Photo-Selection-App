import type { CSSProperties } from 'react';

/** Style object that also accepts CSS custom properties (e.g. `{ '--d': '.4s' }`). */
export type CSSVars = CSSProperties & Record<`--${string}`, string | number>;

export type SlideState = {
  /** This slide is the one currently shown. */
  active: boolean;
  /** This slide was active a moment ago and is being covered/uncovered. */
  leaving: boolean;
  /** Reveal layer is open (slide 1 is always revealed). */
  revealed: boolean;
};

export type SlideProps = {
  state: SlideState;
  /** 1-based position, used for the accessible label. */
  position: number;
  total: number;
  ctaHref: string;
  ctaLabel: string;
  onCtaClick?: () => void;
  /** Optional small print under the CTA. Nothing is rendered when omitted. */
  terms?: string;
};

export type FxKind = 'ring' | 'sweep' | null;

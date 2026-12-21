import type { CSSVars, SlideProps } from './types';

type Tone = 'xmas' | 'ny' | 'pongal';

type Props = Pick<SlideProps, 'ctaHref' | 'ctaLabel' | 'onCtaClick' | 'terms'> & {
  tone: Tone;
  eyebrow: string;
  tagline: string;
  /** Whether the slide is the visible one (controls keyboard focus). */
  active: boolean;
};

const d = (s: number): CSSVars => ({ '--d': `${s}s` });

/**
 * Eyebrow → 25% → FLAT → tagline → CTA, with the staggered reveal from the
 * approved design. Entrance timing lives in festive-offers.css (`.fo-in`).
 */
export function OfferCopy({
  tone,
  eyebrow,
  tagline,
  ctaHref,
  ctaLabel,
  onCtaClick,
  terms,
  active,
}: Props) {
  return (
    <div className="fo-copy">
      <p className="fo-eyebrow fo-in" style={d(0)} aria-hidden="true">
        {eyebrow}
      </p>

      <span className="fo-sr">25% flat. {tagline}</span>

      <div className={`fo-numwrap ${tone === 'ny' ? 'fo-numwrap--gold' : ''}`} aria-hidden="true">
        <div className={`fo-num fo-num--${tone} fo-in`} style={d(0.12)}>
          25<span className="fo-pct">%</span>
        </div>
      </div>

      <p className="fo-flat fo-in" style={d(0.4)} aria-hidden="true">
        FLAT
      </p>

      <p className="fo-sub fo-in" style={d(0.6)} aria-hidden="true">
        {tagline}
      </p>

      <div className="fo-cta-wrap fo-in" style={d(0.85)}>
        <a
          className="fo-cta"
          href={ctaHref}
          onClick={onCtaClick}
          tabIndex={active ? 0 : -1}
        >
          {ctaLabel}
        </a>
      </div>

      {terms ? (
        <p className="fo-terms fo-in" style={d(1)}>
          {terms}
        </p>
      ) : null}
    </div>
  );
}

import type { CSSVars } from './types';

const puff = (delay: number, sx: number): CSSVars => ({
  animationDelay: `${delay}s`,
  '--sx': `${sx}`,
});

/**
 * The supplied Pongal photograph (pot, sugar-cane and kolam, background
 * removed) with rising steam layered over the rice.
 */
export function PongalScene({ assetBase }: { assetBase: string }) {
  return (
    <div className="fo-scene" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="fo-pot"
        src={`${assetBase}/pongal-pot.webp`}
        alt=""
        width={590}
        height={560}
        decoding="async"
        loading="lazy"
      />
      <div className="fo-st fo-st--1" style={puff(0, 6)} />
      <div className="fo-st fo-st--2" style={puff(1.3, -8)} />
      <div className="fo-st fo-st--3" style={puff(2.6, 10)} />
      <div className="fo-st fo-st--4" style={puff(0.65, -5)} />
      <div className="fo-st fo-st--5" style={puff(1.95, 7)} />
    </div>
  );
}

/** Hanging mango-leaf toran with a marigold string. */
export function Toran() {
  return (
    <>
      <div className="fo-tn" aria-hidden="true" />
      <div className="fo-mg" aria-hidden="true" />
    </>
  );
}

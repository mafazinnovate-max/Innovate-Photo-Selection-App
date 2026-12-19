import type { CSSVars } from './types';

/** Five shells: each is a rising trail followed by a radial burst. */
const SHELLS = [
  { c: '#ffc843', t: 0, d: 4.5 },
  { c: '#7bd0ff', t: 1.2, d: 5.2 },
  { c: '#ff6f91', t: 2.4, d: 4.8 },
  { c: '#ffe08a', t: 3.3, d: 5.6 },
  { c: '#b98cff', t: 0.6, d: 5 },
] as const;

export function Fireworks() {
  return (
    <>
      {SHELLS.map((s, i) => {
        const vars: CSSVars = { '--c': s.c, '--t': `${s.t}s`, '--d': `${s.d}s` };
        return (
          <span key={i} aria-hidden="true">
            <i className={`fo-tl fo-fw-tl--${i + 1}`} style={vars} />
            <i className={`fo-bx fo-fw-bx--${i + 1}`} style={vars} />
          </span>
        );
      })}
    </>
  );
}

const LABELS = ['CHRISTMAS', 'NEW YEAR', 'PONGAL'] as const;

type Props = {
  index: number;
  playing: boolean;
  onSelect: (i: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
};

const Chevron = ({ dir }: { dir: 'l' | 'r' }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

/** Prev / progress pills / next / pause. Pills double as slide tabs. */
export function SlideControls({ index, playing, onSelect, onPrev, onNext, onTogglePlay }: Props) {
  return (
    <div className="fo-bar" role="group" aria-label="Festive offer slides">

      {LABELS.map((label, i) => (
        <button
          key={label}
          type="button"
          className={`fo-pill ${i === index ? 'is-active' : ''}`}
          onClick={() => onSelect(i)}
          aria-label={`Show ${label.toLowerCase()} offer`}
          aria-current={i === index ? 'true' : undefined}
        >
          <span className="fo-pill-track" aria-hidden="true">
            {/* key restarts the fill animation whenever the slide changes */}
            <span className="fo-pill-fill" key={i === index ? `on-${index}` : 'off'} />
          </span>
          <span aria-hidden="true">{label}</span>
        </button>
      ))}
    </div>
  );
}

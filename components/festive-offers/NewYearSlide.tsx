import { Fireworks } from './Fireworks';
import { OfferCopy } from './OfferCopy';
import type { SlideProps } from './types';

type Props = SlideProps & { slideClass: string };

export function NewYearSlide({ state, position, total, slideClass, ...cta }: Props) {
  return (
    <div
      className={`${slideClass} fo-slide--ny`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} of ${total}: New Year`}
      aria-hidden={!state.active}
    >
      <div className="fo-par" data-depth="4">
        <div className="fo-stars" aria-hidden="true" />
      </div>
      <div className="fo-drift fo-pr fo-pr--a" aria-hidden="true" />

      <div className="fo-cv">
        <div className="fo-par" data-depth="8">
          <Fireworks />
        </div>
      </div>

      <div className="fo-hz" aria-hidden="true" />
      <div className="fo-par fo-par--bleed" data-depth="14" data-ymode="down">
        <div className="fo-sk" aria-hidden="true" />
      </div>
      <div className="fo-drift fo-pr fo-pr--b" aria-hidden="true" />

      <div className="fo-cv">
        <OfferCopy
          tone="ny"
          eyebrow="FESTIVE OFFERS · NEW YEAR"
          tagline="Start the year with Picknnovate."
          active={state.active}
          {...cta}
        />
      </div>
    </div>
  );
}

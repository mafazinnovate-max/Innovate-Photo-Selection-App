import { OfferCopy } from './OfferCopy';
import { PongalScene, Toran } from './PongalScene';
import type { SlideProps } from './types';

type Props = SlideProps & { assetBase: string; slideClass: string };

export function PongalSlide({ state, position, total, assetBase, slideClass, ...cta }: Props) {
  return (
    <div
      className={`${slideClass} fo-slide--pongal`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} of ${total}: Pongal`}
      aria-hidden={!state.active}
    >
      <div className="fo-cv">
        <div className="fo-par" data-depth="4">
          <div className="fo-ry" aria-hidden="true" />
        </div>
        <div className="fo-par" data-depth="6">
          <div className="fo-sun" aria-hidden="true" />
        </div>
      </div>

      <div className="fo-ground" aria-hidden="true" />

      <div className="fo-cv">
        <div className="fo-par" data-depth="12" data-ymode="down">
          <div className="fo-kb">
            <div className="fo-pglow" aria-hidden="true" />
            <PongalScene assetBase={assetBase} />
          </div>
        </div>
      </div>

      <div className="fo-drift fo-pr fo-pr--c" aria-hidden="true" />
      <Toran />

      <div className="fo-cv">
        <OfferCopy
          tone="pongal"
          eyebrow="FESTIVE OFFERS · PONGAL"
          tagline="Celebrate the harvest with Picknnovate."
          active={state.active}
          {...cta}
        />
      </div>
    </div>
  );
}

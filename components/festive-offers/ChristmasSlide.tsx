import { Bokeh, TreeTwinkle } from './ChristmasLights';
import { OfferCopy } from './OfferCopy';
import { Snowfall } from './Snowfall';
import type { SlideProps } from './types';

type Props = SlideProps & { assetBase: string; slideClass: string };

export function ChristmasSlide({ state, position, total, assetBase, slideClass, ...cta }: Props) {
  return (
    <div
      className={`${slideClass} fo-slide--xmas`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} of ${total}: Christmas`}
      aria-hidden={!state.active}
    >
      <div className="fo-cv">
        <div className="fo-par" data-depth="6">
          <div className="fo-kb2">
            <Bokeh />
          </div>
        </div>
      </div>

      <Snowfall layers="far" />

      <div className="fo-cv">
        <div className="fo-par fo-par--trees">
          <div className="fo-kb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="fo-tree-a"
              src={`${assetBase}/christmas-tree-painted.webp`}
              alt=""
              width={502}
              height={820}
              decoding="async"
              loading="lazy"
              data-depth="9"
              data-ymode="down"
            />
            <div className="fo-tree-glow" />
            <div className="fo-tree-b" data-depth="17" data-ymode="down">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${assetBase}/christmas-tree-gold.webp`}
                alt=""
                width={610}
                height={820}
                decoding="async"
                loading="lazy"
              />
              <TreeTwinkle />
            </div>
          </div>
        </div>
      </div>

      <Snowfall layers="near" />

      <div className="fo-cv">
        <OfferCopy
          tone="xmas"
          eyebrow="FESTIVE OFFERS · CHRISTMAS"
          tagline="Wrap up the season with Picknnovate."
          active={state.active}
          {...cta}
        />
      </div>
    </div>
  );
}

import type { ComponentPropsWithoutRef, ReactElement } from "react";

type GalaxyProps = ComponentPropsWithoutRef<"div"> & {
    density?: number;
    glowIntensity?: number;
    flareIntensity?: number;
    starSpeed?: number;
    starSize?: number;
    twinkleIntensity?: number;
    mouseRepulsion?: boolean;
    clickWarp?: boolean;
    starColors?: string[];
};

declare const Galaxy: (props: GalaxyProps) => ReactElement;
export default Galaxy;

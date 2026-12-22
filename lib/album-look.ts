import type { CSSProperties } from "react";

import {
  DEFAULT_LAYOUT,
  normalizeLayout,
  type SpreadLayout,
} from "@/lib/album-layout";

// The album's cover and the backdrop behind the book. Saved with the draft
// (in the reserved meta row) and frozen into the snapshot when published.

export type BackgroundMode =
  | "glow"
  | "color"
  | "gradient" // top to bottom
  | "center" // second colour in the middle
  | "corner" // second colour in two opposite corners
  | "sides" // second colour on the left and right
  | "image";

// The ways to lay out the two colours, in the order the editor shows them
export const BACKGROUND_STYLES = [
  { mode: "gradient", label: "Top to bottom" },
  { mode: "center", label: "Center glow" },
  { mode: "corner", label: "Corners" },
  { mode: "sides", label: "Sides" },
  { mode: "color", label: "Solid" },
] as const;

export type AlbumBackground = {
  mode: BackgroundMode;
  color: string;
  color2: string;
  imageId: string | null; // used when mode is "image"
  blur: number; // px, for image backgrounds
};

export type AlbumCover = {
  imageId: string | null; // null = the default pattern cover
  coverOnly: boolean; // true = the photo is not also a page
  layout: SpreadLayout; // crop and text on the cover
};

// The back cover. imageId null = the same photo as the front cover.
export type AlbumBackCover = {
  imageId: string | null;
  coverOnly: boolean; // true = the photo is not also a page
  layout: SpreadLayout;
};

// The opening animation customers see. The admin can switch it off and
// choose its words, font and colours.
export const INTRO_FONTS = ["display", "serif", "script", "sans"] as const;
export type IntroFont = (typeof INTRO_FONTS)[number];

export const INTRO_THEMES = [
  { id: "noir", label: "Noir", bg: "#141418", bg2: "#000000", title: "#ffffff", accent: "#d9b26f" },
  { id: "midnight", label: "Midnight", bg: "#16203a", bg2: "#05060a", title: "#ffffff", accent: "#8fb4ff" },
  { id: "wine", label: "Wine", bg: "#4a1424", bg2: "#14060a", title: "#fff1f3", accent: "#f0a3b4" },
  { id: "emerald", label: "Emerald", bg: "#10392c", bg2: "#04100c", title: "#f1fff9", accent: "#7fe0b8" },
  { id: "ivory", label: "Ivory", bg: "#f6f1e7", bg2: "#d8cdb8", title: "#2a2118", accent: "#a8741a" },
  { id: "blush", label: "Blush", bg: "#f7e4e6", bg2: "#e9b9c0", title: "#3b1d24", accent: "#b3405a" },
] as const;

export type AlbumIntro = {
  enabled: boolean;
  font: IntroFont;
  bg: string; // centre colour
  bg2: string; // edge colour
  titleColor: string;
  accent: string; // line, small text and sparkles
  title: string; // "" = the album title
  subtitle: string; // "" = "A digital album"
};

export const DEFAULT_INTRO: AlbumIntro = {
  enabled: true,
  font: "display",
  bg: INTRO_THEMES[0].bg,
  bg2: INTRO_THEMES[0].bg2,
  titleColor: INTRO_THEMES[0].title,
  accent: INTRO_THEMES[0].accent,
  title: "",
  subtitle: "",
};

export type AlbumLook = {
  cover: AlbumCover;
  backCover: AlbumBackCover;
  background: AlbumBackground;
  intro: AlbumIntro;
};

export const DEFAULT_LOOK: AlbumLook = {
  cover: { imageId: null, coverOnly: false, layout: DEFAULT_LAYOUT },
  backCover: { imageId: null, coverOnly: false, layout: DEFAULT_LAYOUT },
  intro: DEFAULT_INTRO,
  background: {
    mode: "glow",
    color: "#0b0b0d",
    color2: "#1c1c22",
    imageId: null,
    blur: 40,
  },
};

export const BACKGROUND_PRESETS: {
  id: string;
  label: string;
  value: Pick<AlbumBackground, "mode" | "color" | "color2">;
}[] = [
  { id: "cinematic", label: "Cinematic", value: { mode: "glow", color: "#0b0b0d", color2: "#1c1c22" } },
  { id: "midnight", label: "Midnight", value: { mode: "gradient", color: "#05060a", color2: "#1b2a50" } },
  { id: "wine", label: "Wine", value: { mode: "gradient", color: "#14060a", color2: "#54172a" } },
  { id: "emerald", label: "Emerald", value: { mode: "gradient", color: "#04100c", color2: "#124434" } },
  { id: "gold", label: "Gold", value: { mode: "gradient", color: "#17110a", color2: "#6b4f24" } },
  { id: "plum", label: "Plum", value: { mode: "gradient", color: "#0e0714", color2: "#3d1d55" } },
  { id: "teal", label: "Teal", value: { mode: "gradient", color: "#031012", color2: "#0f4a52" } },
  { id: "sapphire", label: "Sapphire", value: { mode: "gradient", color: "#040a1c", color2: "#12388a" } },
  { id: "mocha", label: "Mocha", value: { mode: "gradient", color: "#120c09", color2: "#4a3226" } },
  { id: "copper", label: "Copper", value: { mode: "gradient", color: "#150a06", color2: "#7a3b1f" } },
  { id: "charcoal", label: "Charcoal", value: { mode: "gradient", color: "#0f0f11", color2: "#2e2e34" } },
  { id: "rose", label: "Rose", value: { mode: "gradient", color: "#2a0f18", color2: "#a34d68" } },
  { id: "blush", label: "Blush", value: { mode: "gradient", color: "#e9b9c0", color2: "#f9eaec" } },
  { id: "ivory", label: "Ivory", value: { mode: "gradient", color: "#d8cdb8", color2: "#f8f4ec" } },
  { id: "sage", label: "Sage", value: { mode: "gradient", color: "#b9c6b4", color2: "#eef2ea" } },
  { id: "sky", label: "Sky", value: { mode: "gradient", color: "#b7cbe0", color2: "#eef4fb" } },
];

const HEX = /^#[0-9a-f]{6}$/i;
const MODES: BackgroundMode[] = ["glow", "color", "gradient", "center", "corner", "sides", "image"];

export function normalizeBackground(value: unknown): AlbumBackground {
  const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const base = DEFAULT_LOOK.background;

  return {
    mode: MODES.includes(d.mode as BackgroundMode) ? (d.mode as BackgroundMode) : base.mode,
    color: typeof d.color === "string" && HEX.test(d.color) ? d.color : base.color,
    color2: typeof d.color2 === "string" && HEX.test(d.color2) ? d.color2 : base.color2,
    imageId: typeof d.imageId === "string" && d.imageId ? d.imageId : null,
    blur:
      typeof d.blur === "number" && Number.isFinite(d.blur)
        ? Math.min(80, Math.max(0, d.blur))
        : base.blur,
  };
}

export function normalizeIntro(value: unknown): AlbumIntro {
  const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const base = DEFAULT_INTRO;
  const hex = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v : fallback);
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  return {
    enabled: d.enabled !== false,
    font: INTRO_FONTS.includes(d.font as IntroFont) ? (d.font as IntroFont) : base.font,
    bg: hex(d.bg, base.bg),
    bg2: hex(d.bg2, base.bg2),
    titleColor: hex(d.titleColor, base.titleColor),
    accent: hex(d.accent, base.accent),
    title: text(d.title, 60),
    subtitle: text(d.subtitle, 60),
  };
}

export function normalizeLook(value: unknown): AlbumLook {
  const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const cover = (d.cover && typeof d.cover === "object" ? d.cover : {}) as Record<string, unknown>;
  const back = (d.backCover && typeof d.backCover === "object" ? d.backCover : {}) as Record<string, unknown>;

  return {
    backCover: {
      imageId: typeof back.imageId === "string" && back.imageId ? back.imageId : null,
      coverOnly: back.coverOnly === true,
      layout: normalizeLayout(back.layout),
    },
    intro: normalizeIntro(d.intro),
    cover: {
      imageId: typeof cover.imageId === "string" && cover.imageId ? cover.imageId : null,
      coverOnly: cover.coverOnly === true,
      layout: normalizeLayout(cover.layout),
    },
    background: normalizeBackground(d.background),
  };
}

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

// Light backdrops need dark controls and text
export function backgroundIsLight(bg: Pick<AlbumBackground, "mode" | "color" | "color2">) {
  if (bg.mode === "color") return luminance(bg.color) > 0.6;
  if (bg.mode === "glow" || bg.mode === "image") return false;
  return (luminance(bg.color) + luminance(bg.color2)) / 2 > 0.6;
}

// What the viewer draws behind the book. url is the resolved photo.
export type ViewerBackground = Pick<AlbumBackground, "mode" | "color" | "color2" | "blur"> & {
  url?: string | null;
};

export function backdropBase(bg: ViewerBackground): CSSProperties {
  if (bg.mode === "color") return { backgroundColor: bg.color };
  if (bg.mode === "gradient") {
    return { backgroundImage: `linear-gradient(160deg, ${bg.color}, ${bg.color2})` };
  }
  if (bg.mode === "center") {
    return { backgroundImage: `radial-gradient(ellipse at center, ${bg.color2} 0%, ${bg.color} 75%)` };
  }
  if (bg.mode === "corner") {
    // "00" makes the same colour fully transparent, which avoids a grey edge
    const spot = (at: string) => `radial-gradient(circle at ${at}, ${bg.color2} 0%, ${bg.color2}00 60%)`;
    return { backgroundColor: bg.color, backgroundImage: `${spot("0% 0%")}, ${spot("100% 100%")}` };
  }
  if (bg.mode === "sides") {
    return { backgroundImage: `linear-gradient(90deg, ${bg.color2}, ${bg.color} 35%, ${bg.color} 65%, ${bg.color2})` };
  }
  return { backgroundColor: "#000" };
}

import type { CSSProperties } from "react";

// How one spread's image sits inside its frame, like cropping in Canva.
// x and y are fractions of the frame (0.1 = a tenth of its width or height).
export type SpreadLayout = {
  zoom: number;
  x: number;
  y: number;
  fit: "fill" | "fit"; // fill covers the frame, fit shows the whole image
  texts: TextLayer[]; // text placed on top of the photo
};

// ---------------------------------------------------------------------------
// Text layers
// ---------------------------------------------------------------------------

export const TEXT_FONTS = [
  { id: "serif", label: "Classic", stack: '"Cormorant Garamond", "Playfair Display", Georgia, serif' },
  { id: "display", label: "Display", stack: '"Playfair Display", Georgia, "Times New Roman", serif' },
  { id: "script", label: "Script", stack: '"Great Vibes", "Snell Roundhand", "Brush Script MT", cursive' },
  { id: "sans", label: "Modern", stack: '"Montserrat", "Helvetica Neue", Arial, sans-serif' },
] as const;

export type TextFont = (typeof TEXT_FONTS)[number]["id"];

// One stylesheet for every font above. Rendered by the editor and the viewer.
export const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,700;1,400&family=Great+Vibes&family=Montserrat:wght@400;700&family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap";

export const MAX_TEXTS = 12;
export const MIN_TEXT_SIZE = 2;
export const MAX_TEXT_SIZE = 40;

// x and y are the centre of the text as a fraction of the whole frame.
// size is the font size as a percentage of the frame height, so text scales
// with the album on every screen.
export type TextLayer = {
  id: string;
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  font: TextFont;
  bold: boolean;
  italic: boolean;
  spacing: number; // letter spacing in em
};

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export function normalizeText(value: unknown): TextLayer | null {
  if (!value || typeof value !== "object") return null;

  const d = value as Record<string, unknown>;
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;

  const id = typeof d.id === "string" ? d.id.slice(0, 40) : "";
  const text = typeof d.text === "string" ? d.text.slice(0, 200) : "";
  if (!id || !text.trim()) return null;

  return {
    id,
    text,
    x: clamp(num(d.x, 0.5), 0, 1),
    y: clamp(num(d.y, 0.5), 0, 1),
    size: clamp(num(d.size, 8), MIN_TEXT_SIZE, MAX_TEXT_SIZE),
    color: typeof d.color === "string" && HEX.test(d.color) ? d.color : "#ffffff",
    font: TEXT_FONTS.some((f) => f.id === d.font) ? (d.font as TextFont) : "serif",
    bold: d.bold === true,
    italic: d.italic === true,
    spacing: clamp(num(d.spacing, 0), 0, 0.6),
  };
}

export const fontStack = (font: TextFont) =>
  TEXT_FONTS.find((f) => f.id === font)?.stack ?? TEXT_FONTS[0].stack;

// Shared by the editor and the customer's viewer. The frame that holds the
// text must be a size container (container-type: size) so cqh is the frame
// height.
export function textLayerStyle(layer: TextLayer): CSSProperties {
  return {
    position: "absolute",
    left: `${layer.x * 100}%`,
    top: `${layer.y * 100}%`,
    transform: "translate(-50%, -50%)",
    fontSize: `${layer.size}cqh`,
    lineHeight: 1.1,
    color: layer.color,
    fontFamily: fontStack(layer.font),
    fontWeight: layer.bold ? 700 : 400,
    fontStyle: layer.italic ? "italic" : "normal",
    letterSpacing: `${layer.spacing}em`,
    whiteSpace: "pre",
    textAlign: "center",
  };
}

// ---------------------------------------------------------------------------
// Crop
// ---------------------------------------------------------------------------

export const DEFAULT_LAYOUT: SpreadLayout = {
  zoom: 1,
  x: 0,
  y: 0,
  fit: "fill",
  texts: [],
};
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

// Sheet sizes in inches, height 12: width x height of the whole spread
export const FORMATS = [
  { size: "36x12", label: "Landscape" },
  { size: "30x12", label: "Landscape 30" },
  { size: "24x12", label: "Square" },
  { size: "16x12", label: "Portrait" },
] as const;

export const FORMAT_SIZES = ["36x12", "30x12", "24x12", "16x12"] as const;

// Custom sheets: whole inches, width x height of the whole spread
export const MIN_SHEET_IN = 6;
export const MAX_SHEET_IN = 60;

// "36x12" style text with both sides whole inches inside the allowed range
export function isValidSheetSize(size: unknown): size is string {
  if (typeof size !== "string") return false;
  const match = /^(\d{1,2})x(\d{1,2})$/.exec(size);
  if (!match) return false;

  const [width, height] = [Number(match[1]), Number(match[2])];
  return (
    width >= MIN_SHEET_IN &&
    width <= MAX_SHEET_IN &&
    height >= MIN_SHEET_IN &&
    height <= MAX_SHEET_IN
  );
}

// Nearest whole-inch sheet with the same shape as a photo. Pixels give the
// shape only, so the height stays as close to the preferred one as possible.
export function sheetSizeFromPhoto(pxWidth: number, pxHeight: number, preferredHeight = 12): string | null {
  const ratio = pxWidth / pxHeight;
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  const options: { size: string; error: number; distance: number }[] = [];
  for (let h = MIN_SHEET_IN; h <= MAX_SHEET_IN; h++) {
    const w = Math.round(h * ratio);
    if (w < MIN_SHEET_IN || w > MAX_SHEET_IN) continue;
    options.push({ size: `${w}x${h}`, error: Math.abs(w / h - ratio) / ratio, distance: Math.abs(h - preferredHeight) });
  }
  const close = options.filter((o) => o.error <= 0.006);
  close.sort((a, b) => a.distance - b.distance || a.error - b.error);
  options.sort((a, b) => a.error - b.error);
  return (close[0] ?? options[0])?.size ?? null;
}

// The image can slide only as far as it still covers the frame
export function clampLayout(layout: SpreadLayout): SpreadLayout {
  const zoom = clamp(layout.zoom, MIN_ZOOM, MAX_ZOOM);
  const room = (zoom - 1) / 2;

  return {
    zoom,
    x: clamp(layout.x, -room, room),
    y: clamp(layout.y, -room, room),
    fit: layout.fit,
    texts: layout.texts,
  };
}

// Reads a stored or submitted value; anything missing falls back to the default
export function normalizeLayout(value: unknown): SpreadLayout {
  const data = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;

  const seen = new Set<string>();
  const texts = (Array.isArray(data.texts) ? data.texts : [])
    .map(normalizeText)
    .filter((t): t is TextLayer => {
      if (!t || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    })
    .slice(0, MAX_TEXTS);

  return clampLayout({
    zoom: num(data.zoom, 1),
    x: num(data.x, 0),
    y: num(data.y, 0),
    fit: data.fit === "fit" ? "fit" : "fill",
    texts,
  });
}

// Shared by the editor, the preview and the customer's viewer so all three
// show the same crop. The layer is as big as the frame it is drawn in.
export function cropStyle(layout: SpreadLayout): CSSProperties {
  return {
    backgroundSize: layout.fit === "fit" ? "contain" : "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    transform: `translate(${layout.x * 100}%, ${layout.y * 100}%) scale(${layout.zoom})`,
  };
}

export function layerStyle(url: string, layout: SpreadLayout): CSSProperties {
  return { backgroundImage: `url(${JSON.stringify(url)})`, ...cropStyle(layout) };
}

import { DEFAULT_LAYOUT } from "@/lib/album-layout";
import type { ViewerBackground } from "@/lib/album-look";
import type { AlbumLook } from "@/lib/album-look";
import type { AlbumSnapshot } from "@/lib/album-share";

// Every image a published album shows. The customer image route serves them by
// their position in this list, so the page and the route must both use it.
export function snapshotImageKeys({ spreads, look }: AlbumSnapshot) {
  return [
    ...spreads.map((s) => s.key),
    look.cover.key,
    look.backCover.key,
    look.background.key,
  ].filter((key): key is string => Boolean(key));
}

// Turns a published snapshot into AlbumViewer props. urlOf is whatever the
// page already uses to turn a stored key into an image link.
export function viewerPropsFromSnapshot(
  snapshot: AlbumSnapshot,
  urlOf: (key: string) => string,
  patternUrl: string,
  musicUrl?: string, // the page signs the music link and passes it in
) {
  const { cover, backCover, background } = snapshot.look;

  return {
    title: snapshot.title,
    musicUrl,
    sheetWidth: snapshot.sheetWidthIn,
    sheetHeight: snapshot.sheetHeightIn,
    spreads: snapshot.spreads.map(({ key, ...layout }) => ({
      ...layout,
      url: urlOf(key),
    })),
    coverUrl: cover.key ? urlOf(cover.key) : patternUrl,
    coverLayout: cover.layout,
    backCoverUrl: backCover.key ? urlOf(backCover.key) : undefined,
    backCoverLayout: backCover.key ? backCover.layout : undefined,
    intro: false,
    background: {
      mode: background.mode,
      color: background.color,
      color2: background.color2,
      blur: background.blur,
      url: background.key ? urlOf(background.key) : null,
    } satisfies ViewerBackground,
  };
}

// The same for the admin's draft preview. imageUrl gives the link for an
// image id (or null while it is processing).
export function viewerLookFromDraft(
  look: AlbumLook,
  imageUrl: (imageId: string) => string | null,
  patternUrl: string,
) {
  const coverUrl = look.cover.imageId ? imageUrl(look.cover.imageId) : null;
  const backgroundUrl =
    look.background.mode === "image" && look.background.imageId
      ? imageUrl(look.background.imageId)
      : null;
  const { background } = look;
  const backUrl = look.backCover.imageId ? imageUrl(look.backCover.imageId) : null;

  return {
    backCoverUrl: backUrl ?? undefined,
    backCoverLayout: backUrl ? look.backCover.layout : undefined,
    intro: false,
    coverUrl: coverUrl ?? patternUrl,
    coverLayout: coverUrl ? look.cover.layout : { ...DEFAULT_LAYOUT, texts: look.cover.layout.texts },
    background: {
      mode: background.mode === "image" && !backgroundUrl ? "glow" : background.mode,
      color: background.color,
      color2: background.color2,
      blur: background.blur,
      url: backgroundUrl,
    } satisfies ViewerBackground,
  };
}

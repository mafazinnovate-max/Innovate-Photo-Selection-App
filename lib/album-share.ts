import "server-only";

import { randomBytes } from "crypto";

import { orderSpreads } from "@/lib/album-order";
import {
  DEFAULT_LAYOUT,
  normalizeLayout,
  type SpreadLayout,
} from "@/lib/album-layout";
import {
  normalizeBackground,
  normalizeIntro,
  normalizeLook,
  type AlbumIntro,
  type AlbumLook,
  type BackgroundMode,
} from "@/lib/album-look";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Share token
// ---------------------------------------------------------------------------

// 24 random bytes -> exactly 32 URL-safe characters
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;

export function newShareToken() {
  return randomBytes(24).toString("base64url");
}

// ---------------------------------------------------------------------------
// Link expiry
// ---------------------------------------------------------------------------

export const EXPIRY_CHOICES = [
  { value: "never", label: "Never expires", days: null },
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "365", label: "1 year", days: 365 },
] as const;

// A date the admin typed (YYYY-MM-DD): the link works until the end of that day
// in India. Returns undefined when it is not a date from today onwards.
export function expiryFromDate(value: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const end = new Date(`${value}T23:59:59.999+05:30`);
  return end.getTime() > now.getTime() ? end : undefined;
}

// Returns a Date, null (never expires) or undefined (not a valid choice)
export function expiryFromChoice(
  choice: unknown,
  now = new Date(),
): Date | null | undefined {
  const found = EXPIRY_CHOICES.find((item) => item.value === choice);
  if (!found) return undefined;
  if (found.days === null) return null;

  return new Date(now.getTime() + found.days * 24 * 60 * 60 * 1000);
}

export function isLinkExpired(linkExpiresAt: Date | null, now = Date.now()) {
  return Boolean(linkExpiresAt && linkExpiresAt.getTime() <= now);
}

// ---------------------------------------------------------------------------
// Published snapshot
// ---------------------------------------------------------------------------

// The snapshot is a frozen copy of the draft. Customers only ever see this,
// so later draft changes (rename, new uploads, reordering) cannot affect it.
export type SnapshotLook = {
  cover: { key: string | null; layout: SpreadLayout }; // null = default pattern
  backCover: { key: string | null; layout: SpreadLayout }; // null = same as the front
  intro: AlbumIntro;
  background: {
    mode: BackgroundMode;
    color: string;
    color2: string;
    blur: number;
    key: string | null; // the photo behind the book, when mode is "image"
  };
};

export type AlbumSnapshot = {
  version: 1;
  title: string;
  sheetWidthIn: number;
  sheetHeightIn: number;
  musicKey: string | null;
  musicName: string | null;
  look: SnapshotLook;
  spreads: ({ imageId: string; fileName: string | null; key: string } & SpreadLayout)[];
};

// The part of an album that is copied into the snapshot
type DraftAlbum = {
  title: string;
  sheetWidthIn: number;
  sheetHeightIn: number;
  spreadOrder: string[];
  musicKey: string | null;
  musicName: string | null;
  layouts: Record<string, SpreadLayout>;
  look?: AlbumLook; // drafts saved before covers existed have none
};

type DraftImage = {
  id: string;
  fileName: string | null;
  processingStatus: string;
  optimizedKey: string | null;
};

// A spread can be shown once it has been processed
export function isSpreadReady(image: DraftImage) {
  return image.processingStatus === "COMPLETED" && Boolean(image.optimizedKey);
}

export function buildSnapshot(
  album: DraftAlbum,
  images: DraftImage[],
): AlbumSnapshot {
  const look = normalizeLook(album.look);
  const ready = images.filter(isSpreadReady);
  const byId = new Map(ready.map((image) => [image.id, image]));

  const coverImage = look.cover.imageId ? byId.get(look.cover.imageId) : undefined;
  const backdrop =
    look.background.mode === "image" && look.background.imageId
      ? byId.get(look.background.imageId)
      : undefined;
  const backImage = look.backCover.imageId ? byId.get(look.backCover.imageId) : undefined;

  // A photo used only as a cover is not also a page, unless that would leave
  // no pages at all
  const hidden = new Set<string>();
  if (coverImage && look.cover.coverOnly) hidden.add(coverImage.id);
  if (backImage && look.backCover.coverOnly) hidden.add(backImage.id);
  const inside = ready.filter((image) => !hidden.has(image.id));
  const pages = inside.length > 0 ? inside : ready;

  return {
    version: 1,
    title: album.title,
    sheetWidthIn: album.sheetWidthIn,
    sheetHeightIn: album.sheetHeightIn,
    musicKey: album.musicKey,
    musicName: album.musicName,
    look: {
      cover: {
        key: coverImage?.optimizedKey ?? null,
        layout: look.cover.layout,
      },
      backCover: {
        key: backImage?.optimizedKey ?? null,
        layout: look.backCover.layout,
      },
      intro: look.intro,
      background: {
        mode:
          look.background.mode === "image" && !backdrop
            ? "glow"
            : look.background.mode,
        color: look.background.color,
        color2: look.background.color2,
        blur: look.background.blur,
        key: backdrop?.optimizedKey ?? null,
      },
    },
    spreads: orderSpreads(pages, album.spreadOrder).map((image) => ({
      imageId: image.id,
      fileName: image.fileName,
      key: image.optimizedKey as string,
      ...(album.layouts[image.id] ?? DEFAULT_LAYOUT),
    })),
  };
}

function parseSnapshotLook(value: unknown): SnapshotLook {
  const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const cover = (d.cover && typeof d.cover === "object" ? d.cover : {}) as Record<string, unknown>;
  const bg = (d.background && typeof d.background === "object" ? d.background : {}) as Record<string, unknown>;
  const background = normalizeBackground(bg);
  const key = typeof bg.key === "string" ? bg.key : null;

  const back = (d.backCover && typeof d.backCover === "object" ? d.backCover : {}) as Record<string, unknown>;

  return {
    cover: {
      key: typeof cover.key === "string" ? cover.key : null,
      layout: normalizeLayout(cover.layout),
    },
    backCover: {
      key: typeof back.key === "string" ? back.key : null,
      layout: normalizeLayout(back.layout),
    },
    intro: normalizeIntro(d.intro),
    background: {
      mode: background.mode === "image" && !key ? "glow" : background.mode,
      color: background.color,
      color2: background.color2,
      blur: background.blur,
      key,
    },
  };
}

export function parseSnapshot(value: unknown): AlbumSnapshot | null {
  if (!value || typeof value !== "object") return null;

  const data = value as Record<string, unknown>;

  if (
    data.version !== 1 ||
    typeof data.title !== "string" ||
    typeof data.sheetWidthIn !== "number" ||
    typeof data.sheetHeightIn !== "number" ||
    !Array.isArray(data.spreads) ||
    data.spreads.length === 0
  ) {
    return null;
  }

  const spreads: AlbumSnapshot["spreads"] = [];

  for (const item of data.spreads) {
    if (!item || typeof item !== "object") return null;

    const spread = item as Record<string, unknown>;

    if (typeof spread.imageId !== "string" || typeof spread.key !== "string") {
      return null;
    }

    spreads.push({
      imageId: spread.imageId,
      fileName: typeof spread.fileName === "string" ? spread.fileName : null,
      key: spread.key,
      // Snapshots published before crops existed show the plain image
      ...normalizeLayout(spread),
    });
  }

  return {
    version: 1,
    title: data.title,
    sheetWidthIn: data.sheetWidthIn,
    sheetHeightIn: data.sheetHeightIn,
    // Snapshots published before music existed have neither field
    musicKey: typeof data.musicKey === "string" ? data.musicKey : null,
    musicName: typeof data.musicName === "string" ? data.musicName : null,
    // Snapshots published before covers and backgrounds existed have no look
    look: parseSnapshotLook(data.look),
    spreads,
  };
}

// True when what customers see differs from the current draft
export function snapshotDiffersFromDraft(
  snapshot: AlbumSnapshot,
  album: DraftAlbum,
  images: DraftImage[],
) {
  const draft = buildSnapshot(album, images);

  const spreadKey = (spread: AlbumSnapshot["spreads"][number]) =>
    JSON.stringify([
      spread.imageId,
      spread.key,
      spread.zoom,
      spread.x,
      spread.y,
      spread.fit,
      spread.texts,
    ]);

  return (
    snapshot.title !== draft.title ||
    snapshot.sheetWidthIn !== draft.sheetWidthIn ||
    snapshot.sheetHeightIn !== draft.sheetHeightIn ||
    snapshot.musicKey !== draft.musicKey ||
    JSON.stringify(snapshot.look) !== JSON.stringify(draft.look) ||
    snapshot.spreads.length !== draft.spreads.length ||
    snapshot.spreads.some(
      (spread, index) => spreadKey(spread) !== spreadKey(draft.spreads[index]),
    )
  );
}

// ---------------------------------------------------------------------------
// Customer access
// ---------------------------------------------------------------------------

// Returns the album only when the link is valid, published and not expired,
// the event is active and the snapshot is readable. Anything else is null so
// callers can answer with a plain "not found".
export async function findLiveAlbum(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;

  const album = await prisma.album.findUnique({
    where: { shareToken: token },
    select: {
      id: true,
      eventId: true,
      publishedAt: true,
      linkExpiresAt: true,
      publishedSnapshot: true,
      event: {
        select: {
          name: true,
          deletedAt: true,
          studio: { select: { name: true, isActive: true } },
        },
      },
    },
  });

  if (!album || !album.publishedAt) return null;
  if (isLinkExpired(album.linkExpiresAt)) return null;
  if (album.event.deletedAt || !album.event.studio?.isActive) return null;

  const snapshot = parseSnapshot(album.publishedSnapshot);
  if (!snapshot) return null;

  // The Bride or Groom folder that owned the album was deleted
  const folder = await prisma.folder.findFirst({
    where: { eventId: album.eventId, type: "album", name: album.id },
    select: { parentId: true },
  });
  if (folder?.parentId) {
    const owner = await prisma.folder.findUnique({
      where: { id: folder.parentId },
      select: { deletedAt: true },
    });
    if (!owner || owner.deletedAt) return null;
  }

  return {
    snapshot,
    eventName: album.event.name,
    studioName: album.event.studio.name,
  };
}

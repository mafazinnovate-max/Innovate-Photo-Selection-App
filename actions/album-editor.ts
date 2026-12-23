"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";

import { ownedAlbum, requireStudioId } from "@/lib/album-auth";
import { readMusic, writeLook, writeMusic, writeSpreads } from "@/lib/album-draft";
import { MAX_TEXTS, isValidSheetSize, normalizeLayout } from "@/lib/album-layout";
import { normalizeLook } from "@/lib/album-look";
import { MUSIC_MAX_BYTES, MUSIC_TYPES } from "@/lib/album-music";
import { parseSnapshot } from "@/lib/album-share";
import { deleteStoredObjects } from "@/lib/album-storage";
import { prisma } from "@/lib/prisma";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

type Result = { ok: true } | { ok: false; message: string };

const Id = z.string().min(1);
const FAILED = { ok: false, message: "Something went wrong. Please try again." } as const;

const musicPrefix = (studioId: string, albumId: string) =>
  `studios/${studioId}/albums/${albumId}/music/`;

const isMusicType = (type: unknown) =>
  typeof type === "string" && (MUSIC_TYPES as readonly string[]).includes(type);

const Item = z.object({
  imageId: Id,
  zoom: z.number().finite(),
  x: z.number().finite(),
  y: z.number().finite(),
  fit: z.enum(["fill", "fit"]),
  texts: z.array(z.unknown()).max(MAX_TEXTS).optional(),
});
const Draft = z.object({
  size: z.string().refine(isValidSheetSize),
  items: z.array(Item).max(1000),
  // Cover and background. Left out by editors that did not load them, so a
  // save never wipes what is stored.
  look: z.unknown().optional(),
});

// Saves the sheet format, the page order, every crop and text layer, and the
// cover and background in one step. Ids that
// are not images of this album are dropped.
export async function saveAlbumDraft(
  eventId: string,
  albumId: string,
  input: unknown,
): Promise<Result> {
  const studioId = await requireStudioId();
  const draft = Draft.safeParse(input);

  if (!draft.success || !Id.safeParse(eventId).success || !Id.safeParse(albumId).success) {
    return FAILED;
  }

  const folder = await prisma.folder.findFirst({
    where: {
      eventId,
      type: "album",
      name: albumId,
      deletedAt: null,
      event: { studioId, deletedAt: null },
    },
    select: { images: { select: { id: true } } },
  });
  if (!folder) return FAILED;

  const valid = new Set(folder.images.map((image) => image.id));
  const seen = new Set<string>();
  const items = draft.data.items.flatMap((item) => {
    if (!valid.has(item.imageId) || seen.has(item.imageId)) return [];
    seen.add(item.imageId);
    return [{ imageId: item.imageId, layout: normalizeLayout(item) }];
  });

  const [sheetWidthIn, sheetHeightIn] = draft.data.size.split("x").map(Number);

  const saved = await prisma.album.updateMany({
    where: ownedAlbum(studioId, eventId, albumId),
    data: { sheetWidthIn, sheetHeightIn },
  });
  if (saved.count === 0) return FAILED;

  await writeSpreads(albumId, items);

  if (draft.data.look !== undefined) {
    // Photos picked for the cover or the backdrop must belong to this album
    const look = normalizeLook(draft.data.look);
    if (look.cover.imageId && !valid.has(look.cover.imageId)) {
      look.cover.imageId = null;
    }
    if (look.backCover.imageId && !valid.has(look.backCover.imageId)) {
      look.backCover.imageId = null;
    }
    if (look.background.imageId && !valid.has(look.background.imageId)) {
      look.background.imageId = null;
      if (look.background.mode === "image") look.background.mode = "glow";
    }
    await writeLook(albumId, look);
  }

  revalidatePath(`/album/${eventId}/${albumId}`);
  return { ok: true };
}

// Step 1 of adding music: the browser uploads straight to R2 with this URL
export async function prepareMusicUpload(
  eventId: string,
  albumId: string,
  contentType: string,
  fileSize: number,
): Promise<
  { ok: true; uploadUrl: string; key: string } | { ok: false; message: string }
> {
  const studioId = await requireStudioId();

  if (
    !isMusicType(contentType) ||
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0 ||
    fileSize > MUSIC_MAX_BYTES
  ) {
    return {
      ok: false,
      message: "Choose an MP3, M4A, AAC, WAV or OGG file up to 15 MB.",
    };
  }

  const album = await prisma.album.findFirst({
    where: ownedAlbum(studioId, eventId, albumId),
    select: { id: true },
  });
  if (!album) return FAILED;

  const key = `${musicPrefix(studioId, albumId)}${randomUUID()}`;
  const uploadUrl = await getSignedUrl(
    r2,
    new PutObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key, ContentType: contentType }),
    { expiresIn: 900 },
  );

  return { ok: true, uploadUrl, key };
}

// Removes the file that the draft stops using, unless customers still hear it
// through the published snapshot
async function dropOldMusic(
  album: { musicKey: string | null; publishedAt: Date | null; publishedSnapshot: unknown },
  keep: string | null,
) {
  const inUse = album.publishedAt
    ? parseSnapshot(album.publishedSnapshot)?.musicKey
    : null;

  if (album.musicKey && album.musicKey !== keep && album.musicKey !== inUse) {
    await deleteStoredObjects([album.musicKey]);
  }
}

// Step 2: check what actually arrived in R2, then attach it to the album
export async function saveAlbumMusic(
  eventId: string,
  albumId: string,
  key: string,
  fileName: string,
): Promise<Result> {
  const studioId = await requireStudioId();

  const prefix = musicPrefix(studioId, albumId);
  if (
    !key.startsWith(prefix) ||
    key.slice(prefix.length).includes("/") ||
    key.includes("..")
  ) {
    return FAILED;
  }

  const found = await prisma.album.findFirst({
    where: ownedAlbum(studioId, eventId, albumId),
    select: { publishedAt: true, publishedSnapshot: true },
  });
  if (!found) return FAILED;
  const album = { ...found, ...(await readMusic(albumId)) };

  try {
    const object = await r2.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }),
    );

    if (
      !object.ContentLength ||
      object.ContentLength > MUSIC_MAX_BYTES ||
      !isMusicType(object.ContentType)
    ) {
      await deleteStoredObjects([key]);
      return { ok: false, message: "That file is not a valid music file." };
    }
  } catch {
    return { ok: false, message: "The upload did not finish. Please try again." };
  }

  await writeMusic(albumId, {
    musicKey: key,
    musicName: fileName.trim().slice(0, 120) || "Music",
  });

  await dropOldMusic(album, key);

  revalidatePath(`/album/${eventId}/${albumId}`);
  return { ok: true };
}

export async function removeAlbumMusic(
  eventId: string,
  albumId: string,
): Promise<Result> {
  const studioId = await requireStudioId();

  const found = await prisma.album.findFirst({
    where: ownedAlbum(studioId, eventId, albumId),
    select: { publishedAt: true, publishedSnapshot: true },
  });
  if (!found) return FAILED;
  const album = { ...found, ...(await readMusic(albumId)) };

  await writeMusic(albumId, { musicKey: null, musicName: null });

  await dropOldMusic(album, null);

  revalidatePath(`/album/${eventId}/${albumId}`);
  return { ok: true };
}

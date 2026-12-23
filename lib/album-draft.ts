import "server-only";

import type { Prisma } from "@prisma/client";

import {
  normalizeLayout,
  type SpreadLayout,
} from "@/lib/album-layout";
import { normalizeLook, type AlbumLook } from "@/lib/album-look";
import { prisma } from "@/lib/prisma";

// The draft lives in the AlbumPage table, so the Album table needs no extra
// columns. One row per spread (position 0, 1, 2 ...) holds the image and its
// crop and text. One reserved row at position -1 holds the music and the
// look (cover and background).
const META = -1;

const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;

const asObject = (value: unknown) =>
  (value && typeof value === "object" ? value : {}) as Record<string, unknown>;

export function musicFromSlots(slots: unknown) {
  const data = asObject(slots);
  return { musicKey: str(data.musicKey), musicName: str(data.musicName) };
}

export function lookFromSlots(slots: unknown): AlbumLook {
  return normalizeLook(asObject(slots).look);
}

export async function readDraft(albumId: string) {
  const rows = await prisma.albumPage.findMany({
    where: { albumId },
    orderBy: { position: "asc" },
    select: { position: true, slots: true },
  });

  const spreadOrder: string[] = [];
  const layouts: Record<string, SpreadLayout> = {};
  let music = musicFromSlots(null);
  let look = lookFromSlots(null);

  for (const row of rows) {
    if (row.position === META) {
      music = musicFromSlots(row.slots);
      look = lookFromSlots(row.slots);
      continue;
    }

    const imageId = str(asObject(row.slots).imageId);
    if (!imageId) continue;

    spreadOrder.push(imageId);
    layouts[imageId] = normalizeLayout(row.slots);
  }

  return { spreadOrder, layouts, look, ...music };
}

async function readMetaRow(albumId: string) {
  const row = await prisma.albumPage.findUnique({
    where: { albumId_position: { albumId, position: META } },
    select: { slots: true },
  });

  return row?.slots ?? null;
}

export async function readMusic(albumId: string) {
  return musicFromSlots(await readMetaRow(albumId));
}

export async function readLook(albumId: string) {
  return lookFromSlots(await readMetaRow(albumId));
}

// Replaces the page order and every crop in one step
export async function writeSpreads(
  albumId: string,
  items: { imageId: string; layout: SpreadLayout }[],
) {
  await prisma.$transaction([
    prisma.albumPage.deleteMany({ where: { albumId, position: { gte: 0 } } }),
    prisma.albumPage.createMany({
      data: items.map((item, position) => ({
        albumId,
        position,
        layoutType: "spread",
        slots: { imageId: item.imageId, ...item.layout } as Prisma.InputJsonValue,
      })),
    }),
  ]);
}

// Music and look share one row, so each write keeps the other one
async function writeMeta(albumId: string, patch: Record<string, unknown>) {
  const slots = { ...asObject(await readMetaRow(albumId)), ...patch } as Prisma.InputJsonValue;

  await prisma.albumPage.upsert({
    where: { albumId_position: { albumId, position: META } },
    create: { albumId, position: META, layoutType: "meta", slots },
    update: { slots },
  });
}

export async function writeMusic(
  albumId: string,
  music: { musicKey: string | null; musicName: string | null },
) {
  await writeMeta(albumId, music);
}

export async function writeLook(albumId: string, look: AlbumLook) {
  await writeMeta(albumId, { look });
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStudioId } from "@/lib/album-auth";
import { resolveAlbumParent } from "@/lib/album-parent";
import { FORMAT_SIZES } from "@/lib/album-layout";
import { removeAlbum } from "@/lib/album-remove";
import { prisma } from "@/lib/prisma";

const SIZES = FORMAT_SIZES;
const Id = z.string().min(1);
const Title = z.string().trim().min(1).max(60);

// The list page of one owner: the event, or the Bride / Groom folder
function listUrl(eventId: string, parentId?: string | null, error?: string) {
  const query = new URLSearchParams();
  if (parentId) query.set("folder", parentId);
  if (error) query.set("error", error);
  return `/album/${eventId}${query.size ? `?${query}` : ""}`;
}

// A title must be unique within its owner: the event, or the Bride / Groom
// folder in bride and groom mode
async function titleTaken(
  eventId: string,
  title: string,
  parentId: string | null,
  exceptId?: string,
) {
  const folders = await prisma.folder.findMany({
    where: { eventId, type: "album", parentId, deletedAt: null },
    select: { name: true },
  });

  const album = await prisma.album.findFirst({
    where: {
      eventId,
      id: { in: folders.map((folder) => folder.name), ...(exceptId ? { not: exceptId } : {}) },
      title: { equals: title, mode: "insensitive" },
    },
    select: { id: true },
  });

  return Boolean(album);
}

export async function createAlbum(eventId: string, formData: FormData) {
  const studioId = await requireStudioId();

  const title = Title.safeParse(formData.get("title"));
  const size = z.enum(SIZES).safeParse(formData.get("size"));
  if (!title.success || !size.success || !Id.safeParse(eventId).success) return;

  const event = await prisma.event.findFirst({
    where: { id: eventId, studioId, deletedAt: null },
    select: { id: true, galleryMode: true },
  });
  if (!event) return;

  const parent = await resolveAlbumParent(
    event.id,
    event.galleryMode,
    formData.get("parentId"),
  );
  if (!parent.ok) return;

  if (await titleTaken(event.id, title.data, parent.parentId)) {
    redirect(listUrl(eventId, parent.parentId, "duplicate"));
  }

  const last = await prisma.album.aggregate({
    where: { eventId: event.id },
    _max: { sortOrder: true },
  });

  const [sheetWidthIn, sheetHeightIn] = size.data.split("x").map(Number);

  // The album and its hidden upload folder are created together, so an album
  // can never exist without a folder
  await prisma.$transaction(async (tx) => {
    const album = await tx.album.create({
      data: {
        eventId: event.id,
        title: title.data,
        sheetWidthIn,
        sheetHeightIn,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
      select: { id: true },
    });

    await tx.folder.create({
      data: {
        eventId: event.id,
        type: "album",
        name: album.id,
        parentId: parent.parentId,
      },
    });
  });

  revalidatePath(`/album/${eventId}`);
  redirect(listUrl(eventId, parent.parentId));
}

export async function renameAlbum(
  eventId: string,
  albumId: string,
  formData: FormData,
) {
  const studioId = await requireStudioId();

  const title = Title.safeParse(formData.get("title"));
  if (!title.success || !Id.safeParse(albumId).success) return;

  // Confirm ownership before looking at other titles in the event
  const album = await prisma.album.findFirst({
    where: { id: albumId, eventId, event: { studioId, deletedAt: null } },
    select: { id: true },
  });
  if (!album) return;

  const folder = await prisma.folder.findFirst({
    where: { eventId, type: "album", name: albumId, deletedAt: null },
    select: { parentId: true },
  });

  if (await titleTaken(eventId, title.data, folder?.parentId ?? null, albumId)) {
    redirect(listUrl(eventId, folder?.parentId, "duplicate"));
  }

  await prisma.album.updateMany({
    where: { id: albumId, eventId, event: { studioId, deletedAt: null } },
    data: { title: title.data },
  });

  revalidatePath(`/album/${eventId}`);
  redirect(listUrl(eventId, folder?.parentId)); // clears any old error message
}


export async function deleteAlbum(eventId: string, albumId: string) {
  const studioId = await requireStudioId();

  if (
    !Id.safeParse(eventId).success ||
    !Id.safeParse(albumId).success
  ) {
    return;
  }

  // A live album can be deleted too: its customer link stops working
  const owned = await prisma.album.findFirst({
    where: { id: albumId, eventId, event: { studioId, deletedAt: null } },
    select: { id: true },
  });
  if (owned) await removeAlbum(eventId, albumId);

  revalidatePath(`/album/${eventId}`);
}
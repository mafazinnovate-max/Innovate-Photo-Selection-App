"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStudioId } from "@/lib/album-auth";
import { FORMAT_SIZES } from "@/lib/album-layout";
import { readMusic } from "@/lib/album-draft";
import { parseSnapshot } from "@/lib/album-share";
import { deleteStoredObjects } from "@/lib/album-storage";
import { prisma } from "@/lib/prisma";

const SIZES = FORMAT_SIZES;
const Id = z.string().min(1);
const Title = z.string().trim().min(1).max(60);

// A title must be unique within its event (every album sits directly under
// the event)
async function titleTaken(
  eventId: string,
  title: string,
  exceptId?: string,
) {
  const folders = await prisma.folder.findMany({
    where: { eventId, type: "album", deletedAt: null },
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
    select: { id: true },
  });
  if (!event) return;

  if (await titleTaken(event.id, title.data)) {
    redirect(`/album/${eventId}?error=duplicate`);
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
        parentId: null,
      },
    });
  });

  revalidatePath(`/album/${eventId}`);
  redirect(`/album/${eventId}`);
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

  if (await titleTaken(eventId, title.data, albumId)) {
    redirect(`/album/${eventId}?error=duplicate`);
  }

  await prisma.album.updateMany({
    where: { id: albumId, eventId, event: { studioId, deletedAt: null } },
    data: { title: title.data },
  });

  revalidatePath(`/album/${eventId}`);
  redirect(`/album/${eventId}`); // clears any old error message
}


export async function deleteAlbum(eventId: string, albumId: string) {
  const studioId = await requireStudioId();

  if (
    !Id.safeParse(eventId).success ||
    !Id.safeParse(albumId).success
  ) {
    return;
  }

  // Read the music files first, the album row is gone after the delete.
  // A live album can be deleted too: its customer link stops working.
  const draft = await prisma.album.findFirst({
    where: {
      id: albumId,
      eventId,
      event: { studioId, deletedAt: null },
    },
    select: { publishedSnapshot: true },
  });
  const music = draft ? await readMusic(albumId) : null;

  const deleted = await prisma.$transaction(async (tx) => {
    // Delete only an album belonging to this studio.
    const removed = await tx.album.deleteMany({
      where: {
        id: albumId,
        eventId,
        event: { studioId, deletedAt: null },
      },
    });

    // Do nothing if the album is missing.
    if (removed.count === 0) return false;

    // Find the album's hidden upload folder.
    const folder = await tx.folder.findFirst({
      where: {
        eventId,
        type: "album",
        name: albumId,
        deletedAt: null,
      },
      select: { id: true },
    });

    // Retire the folder without deleting its images.
    if (folder) {
      // Release duplicate hashes so these photos can be uploaded again.
      await tx.image.updateMany({
        where: { folderId: folder.id },
        data: { fileHash: null },
      });

      await tx.folder.update({
        where: { id: folder.id },
        data: { deletedAt: new Date() },
      });
    }

    return true;
  });

  // Photos are kept, but the music belongs to this album alone
  if (deleted && draft) {
    await deleteStoredObjects([
      music?.musicKey,
      parseSnapshot(draft.publishedSnapshot)?.musicKey,
    ]);
  }

  revalidatePath(`/album/${eventId}`);
}
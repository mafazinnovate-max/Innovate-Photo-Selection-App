import "server-only";

import { musicFromSlots } from "@/lib/album-draft";
import { parseSnapshot } from "@/lib/album-share";
import { deleteStoredObjects } from "@/lib/album-storage";
import { prisma } from "@/lib/prisma";

// Deletes one album for good: its customer link, photos and music. Its hidden
// upload folder is retired. The caller must have checked that the event belongs
// to the studio.
export async function removeAlbum(eventId: string, albumId: string) {
  // Read the music files first, the rows are gone after the delete
  const album = await prisma.album.findFirst({
    where: { id: albumId, eventId },
    select: {
      publishedSnapshot: true,
      pages: { where: { position: -1 }, select: { slots: true } },
    },
  });
  if (!album) return;

  // Only this album's hidden folder, never a gallery folder
  const images = await prisma.image.findMany({
    where: { folder: { eventId, type: "album", name: albumId } },
    select: { storageKey: true, optimizedKey: true, thumbnailKey: true, imageUrl: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.album.deleteMany({ where: { id: albumId, eventId } });

    const folder = await tx.folder.findFirst({
      where: { eventId, type: "album", name: albumId, deletedAt: null },
      select: { id: true },
    });
    if (!folder) return;

    await tx.image.deleteMany({ where: { folderId: folder.id } });
    await tx.folder.update({
      where: { id: folder.id },
      data: { deletedAt: new Date() },
    });
  });

  // imageUrl can be an old web address, so keep only keys of this event
  const photoKeys = images
    .flatMap((i) => [i.storageKey, i.optimizedKey, i.thumbnailKey, i.imageUrl])
    .filter((key) => key?.startsWith("studios/") && key.includes(`/events/${eventId}/`));

  await deleteStoredObjects([
    ...photoKeys,
    musicFromSlots(album.pages[0]?.slots).musicKey,
    parseSnapshot(album.publishedSnapshot)?.musicKey,
  ]);
}
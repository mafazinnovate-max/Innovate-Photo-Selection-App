"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { ownedAlbum, requireStudioId } from "@/lib/album-auth";
import {
  buildSnapshot,
  expiryFromChoice,
  expiryFromDate,
  isLinkExpired,
  isSpreadReady,
  newShareToken,
  parseSnapshot,
} from "@/lib/album-share";
import { readDraft } from "@/lib/album-draft";
import { deleteStoredObjects } from "@/lib/album-storage";
import { prisma } from "@/lib/prisma";

const Id = z.string().min(1);

const validIds = (eventId: string, albumId: string) =>
  Id.safeParse(eventId).success && Id.safeParse(albumId).success;

// Publish (or republish) the current draft. The published copy is a frozen
// snapshot, so later changes to the draft never reach customers until the
// admin publishes again. The share link stays the same across republishing.
export async function publishAlbum(
  eventId: string,
  albumId: string,
  formData: FormData,
) {
  const studioId = await requireStudioId();
  if (!validIds(eventId, albumId)) return;

  const back = `/album/${eventId}/${albumId}`;

  const album = await prisma.album.findFirst({
    where: ownedAlbum(studioId, eventId, albumId),
    select: {
      title: true,
      sheetWidthIn: true,
      sheetHeightIn: true,
      shareToken: true,
      linkExpiresAt: true,
      publishedSnapshot: true,
    },
  });
  if (!album) return;

  const folder = await prisma.folder.findFirst({
    where: { eventId, type: "album", name: albumId, deletedAt: null },
    select: {
      images: {
        select: {
          id: true,
          fileName: true,
          processingStatus: true,
          optimizedKey: true,
        },
      },
    },
  });

  const images = folder?.images ?? [];

  // Wait until every spread has finished processing
  if (
    images.some(
      (image) =>
        image.processingStatus === "PENDING" ||
        image.processingStatus === "PROCESSING",
    )
  ) {
    redirect(`${back}?error=processing`);
  }

  if (!images.some(isSpreadReady)) redirect(`${back}?error=empty`);

  const now = new Date();
  const choice = formData.get("expiry");

  let linkExpiresAt: Date | null | undefined;

  const typed = formData.get("expiryDate");

  // A typed date wins over the dropdown
  if (typeof typed === "string" && typed) {
    linkExpiresAt = expiryFromDate(typed, now);
  } else if (choice === "keep") {
    // Only an existing link that has not expired can keep its expiry.
    // A null expiry means "never expires" and is kept as null.
    linkExpiresAt =
      album.shareToken &&
      !isLinkExpired(album.linkExpiresAt, now.getTime())
        ? album.linkExpiresAt
        : undefined;
  } else {
    linkExpiresAt = expiryFromChoice(choice, now);
  }

  if (linkExpiresAt === undefined) redirect(`${back}?error=expiry`);

  const snapshot = buildSnapshot({ ...album, ...(await readDraft(albumId)) }, images);

  await prisma.album.updateMany({
    where: ownedAlbum(studioId, eventId, albumId),
    data: {
      publishedSnapshot: snapshot as Prisma.InputJsonValue,
      publishedAt: now,
      shareToken: album.shareToken ?? newShareToken(),
      linkExpiresAt,
    },
  });

  // Music that the previous snapshot used and the new one does not is now
  // unreachable, so it can go
  const previousMusic = parseSnapshot(album.publishedSnapshot)?.musicKey;
  if (previousMusic && previousMusic !== snapshot.musicKey) {
    await deleteStoredObjects([previousMusic]);
  }

  revalidatePath(back);
  revalidatePath(`/album/${eventId}`);
  redirect(back);
}

// Switch the link off. The snapshot and the link are kept, so republishing
// brings the same link back with the latest draft.
export async function unpublishAlbum(eventId: string, albumId: string) {
  const studioId = await requireStudioId();
  if (!validIds(eventId, albumId)) return;

  await prisma.album.updateMany({
    where: { ...ownedAlbum(studioId, eventId, albumId), publishedAt: { not: null } },
    data: { publishedAt: null },
  });

  revalidatePath(`/album/${eventId}/${albumId}`);
  revalidatePath(`/album/${eventId}`);
  redirect(`/album/${eventId}/${albumId}`);
}

// Replace the link with a new one. The old link stops working for good, which
// unpublishing alone does not do (republishing would bring it back).
export async function resetAlbumLink(eventId: string, albumId: string) {
  const studioId = await requireStudioId();
  if (!validIds(eventId, albumId)) return;

  await prisma.album.updateMany({
    where: { ...ownedAlbum(studioId, eventId, albumId), shareToken: { not: null } },
    data: { shareToken: newShareToken() },
  });

  revalidatePath(`/album/${eventId}/${albumId}`);
  redirect(`/album/${eventId}/${albumId}`);
}

// Change when a published link expires, counted from today
export async function setAlbumExpiry(
  eventId: string,
  albumId: string,
  formData: FormData,
) {
  const studioId = await requireStudioId();
  if (!validIds(eventId, albumId)) return;

  const back = `/album/${eventId}/${albumId}`;
  const linkExpiresAt = expiryFromChoice(formData.get("expiry"));

  if (linkExpiresAt === undefined) redirect(`${back}?error=expiry`);

  await prisma.album.updateMany({
    where: { ...ownedAlbum(studioId, eventId, albumId), publishedAt: { not: null } },
    data: { linkExpiresAt },
  });

  revalidatePath(back);
  redirect(back);
}

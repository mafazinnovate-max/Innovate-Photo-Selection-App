"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// New albums get their folder when they are created. This only repairs
// albums that were created before that change and have no folder yet.
export async function createAlbumFolder(
  eventId: string,
  albumId: string,
) {
  const token = (await cookies()).get("auth-token")?.value;
  const session = token ? await verifyAuthToken(token) : null;

  if (!session || session.role !== "admin" || !session.studioId) {
    redirect("/login");
  }

  const album = await prisma.album.findFirst({
    where: {
      id: albumId,
      eventId,
      event: {
        studioId: session.studioId,
        deletedAt: null,
        studio: { isActive: true },
      },
    },
    select: { id: true },
  });

  if (!album) notFound();

  const existing = await prisma.folder.findFirst({
    where: { eventId, type: "album", name: albumId, deletedAt: null },
    select: { id: true },
  });

  if (!existing) {
    await prisma.folder.create({
      data: { eventId, type: "album", name: albumId, parentId: null },
    });
  }

  revalidatePath(`/album/${eventId}/${albumId}`);
}

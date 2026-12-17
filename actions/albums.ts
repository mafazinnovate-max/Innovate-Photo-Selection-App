"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const SIZES = ["36x12", "30x12", "24x12"] as const;
const Id = z.string().min(1);
const Title = z.string().trim().min(1).max(60);

// Server actions can be called directly, so every action checks the login
async function requireStudioId() {
  const token = (await cookies()).get("auth-token")?.value;
  const session = token ? await verifyAuthToken(token) : null;

  if (!session || session.role !== "admin" || !session.studioId) {
    redirect("/login");
  }

  const studio = await prisma.studio.findFirst({
    where: { id: session.studioId, isActive: true },
    select: { id: true },
  });

  if (!studio) redirect("/login");

  return studio.id;
}

async function titleTaken(eventId: string, title: string, exceptId?: string) {
  const album = await prisma.album.findFirst({
    where: {
      eventId,
      title: { equals: title, mode: "insensitive" },
      ...(exceptId ? { id: { not: exceptId } } : {}),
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

  await prisma.album.create({
    data: {
      eventId: event.id,
      title: title.data,
      sheetWidthIn,
      sheetHeightIn,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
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
  if (!Id.safeParse(albumId).success) return;

  // Drafts only: a published album may have a link that customers use.
  // Removes the album and its page records. Photos are not touched.
  await prisma.album.deleteMany({
    where: {
      id: albumId,
      eventId,
      publishedAt: null,
      event: { studioId, deletedAt: null },
    },
  });

  revalidatePath(`/album/${eventId}`);
}
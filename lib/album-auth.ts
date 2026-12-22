import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Server actions can be called directly, so every action checks the login
export async function requireStudioId() {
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

// The album must belong to this studio and to an active event
export const ownedAlbum = (
  studioId: string,
  eventId: string,
  albumId: string,
) => ({
  id: albumId,
  eventId,
  event: { studioId, deletedAt: null },
});

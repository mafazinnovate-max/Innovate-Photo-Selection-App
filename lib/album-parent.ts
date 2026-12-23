import "server-only";

import { prisma } from "@/lib/prisma";

type ParentResult =
  | { ok: true; parentId: string | null }
  | { ok: false; reason: "parent-required" | "parent-invalid" };

// Single mode: albums belong directly to the event (no parent).
// Bride and groom mode: the album must sit under one top-level folder.
export async function resolveAlbumParent(
  eventId: string,
  galleryMode: string,
  rawParentId: unknown,
): Promise<ParentResult> {
  if (galleryMode !== "bride_groom") return { ok: true, parentId: null };

  if (typeof rawParentId !== "string" || !rawParentId) {
    return { ok: false, reason: "parent-required" };
  }

  const parent = await prisma.folder.findFirst({
    where: {
      id: rawParentId,
      eventId,
      parentId: null,
      deletedAt: null,
      type: { not: "album" },
    },
    select: { id: true },
  });

  return parent
    ? { ok: true, parentId: parent.id }
    : { ok: false, reason: "parent-invalid" };
}

// Bride / Groom choices for the album forms
export async function listAlbumParents(eventId: string) {
  return prisma.folder.findMany({
    where: { eventId, parentId: null, deletedAt: null, type: { not: "album" } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
}

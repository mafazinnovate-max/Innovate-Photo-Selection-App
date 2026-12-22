import "server-only";

import { parseSnapshot } from "@/lib/album-share";
import { prisma } from "@/lib/prisma";

// An album's hidden upload folder has type "album" and the album id as its
// name. Customers are served the images frozen in the published snapshot, so
// only those images are protected. Pages uploaded after publishing can still
// be deleted without touching the customer's version.
export async function isInPublishedAlbum(
  images: { id: string; folder: { type: string; name: string } }[],
) {
  const albumIds = [
    ...new Set(
      images
        .filter(({ folder }) => folder.type === "album")
        .map(({ folder }) => folder.name),
    ),
  ];

  if (albumIds.length === 0) return false;

  const published = await prisma.album.findMany({
    where: { id: { in: albumIds }, publishedAt: { not: null } },
    select: { id: true, publishedSnapshot: true },
  });

  const frozen = new Map<string, string[] | null>(
    published.map((album) => [
      album.id,
      // An unreadable snapshot protects the whole album, the safe default
      parseSnapshot(album.publishedSnapshot)?.spreads.map((s) => s.imageId) ??
        null,
    ] as [string, string[] | null]),
  );

  return images.some(({ id, folder }) => {
    if (folder.type !== "album" || !frozen.has(folder.name)) return false;
    const ids = frozen.get(folder.name);
    return !ids || ids.includes(id);
  });
}

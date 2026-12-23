import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { notFound } from "next/navigation";

import AlbumList, { type AlbumListItem } from "@/components/album/album-list";
import AlbumShell from "@/components/album/album-shell";
import { requireStudioId } from "@/lib/album-auth";
import { readDraft } from "@/lib/album-draft";
import { orderSpreads } from "@/lib/album-order";
import { isLinkExpired, isSpreadReady, parseSnapshot, snapshotDiffersFromDraft } from "@/lib/album-share";
import { prisma } from "@/lib/prisma";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

export const dynamic = "force-dynamic";

const signed = (key: string) =>
  getSignedUrl(r2, new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }), { expiresIn: 3600 });

export default async function EAlbumsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ eventId }, { error }] = await Promise.all([params, searchParams]);
  const studioId = await requireStudioId();

  const event = await prisma.event.findFirst({
    where: { id: eventId, studioId, deletedAt: null },
    select: { id: true, name: true, clientName: true },
  });
  if (!event) notFound();

  const albums = await prisma.album.findMany({
    where: { eventId: event.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      sheetWidthIn: true,
      sheetHeightIn: true,
      publishedAt: true,
      publishedSnapshot: true,
      shareToken: true,
      linkExpiresAt: true,
    },
  });

  const items: AlbumListItem[] = await Promise.all(
    albums.map(async (album) => {
      const draft = await readDraft(album.id);
      const published = Boolean(album.publishedAt);

      // The album's photos live in a folder named after the album id
      const images = await prisma.image.findMany({
        where: { folder: { eventId: event.id, type: "album", name: album.id, deletedAt: null } },
        select: { id: true, fileName: true, processingStatus: true, optimizedKey: true, thumbnailKey: true },
      });

      // Spreads are the processed photos, in the saved order (new ones follow
      // by file name). A photo used only as the cover is not also a page.
      const ready = images.filter(isSpreadReady);
      const coverImage = ready.find((image) => image.id === draft.look.cover.imageId);
      const pages =
        coverImage && draft.look.cover.coverOnly && ready.length > 1
          ? ready.filter((image) => image.id !== coverImage.id)
          : ready;
      const ordered = orderSpreads(pages, draft.spreadOrder);

      const cover = coverImage ?? ordered[0];
      const coverKey = cover?.thumbnailKey ?? cover?.optimizedKey ?? null;

      const snapshot = published ? parseSnapshot(album.publishedSnapshot) : null;
      const hasUnpublishedChanges = snapshot
        ? snapshotDiffersFromDraft(snapshot, { ...album, ...draft }, images)
        : false;

      return {
        id: album.id,
        title: album.title,
        sheetWidthIn: album.sheetWidthIn,
        sheetHeightIn: album.sheetHeightIn,
        spreads: ordered.length,
        published,
        coverUrl: coverKey ? await signed(coverKey) : null,
        shareToken: published && !isLinkExpired(album.linkExpiresAt) ? album.shareToken : null,
        publishedAt: album.publishedAt?.toISOString() ?? null,
        linkExpiresAt: album.linkExpiresAt?.toISOString() ?? null,
        hasUnpublishedChanges,
      };
    }),
  );

  return (
    <AlbumShell
      backHref={`/events/${event.id}`}
      backLabel="Back to event"
      title="E-albums"
      subtitle={`${event.name}, for ${event.clientName}`}
    >
      <AlbumList eventId={event.id} albums={items} error={error} />
    </AlbumShell>
  );
}

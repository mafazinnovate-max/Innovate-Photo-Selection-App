import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ArrowLeft } from "lucide-react";

import { createAlbumFolder } from "@/actions/album-folder";
import UploadDropzone from "@/components/admin/upload-dropzone";
import UploadNavigationGuard from "@/components/admin/upload-navigation-guard";
import AlbumEditor from "@/components/album/album-editor";
import AlbumStudio from "@/components/album/album-studio";
import { ui } from "@/components/album/album-ui";
import MusicCard from "@/components/album/music-card";
import PublishPanel from "@/components/album/publish-panel";
import { readDraft } from "@/lib/album-draft";
import { DEFAULT_LAYOUT } from "@/lib/album-layout";
import { orderSpreads } from "@/lib/album-order";
import {
  isSpreadReady,
  parseSnapshot,
  snapshotDiffersFromDraft,
} from "@/lib/album-share";
import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

interface AlbumPageProps {
  params: Promise<{ eventId: string; albumId: string }>;
  searchParams: Promise<{ error?: string }>;
}

// Sign from the start of the hour, so a refresh returns the same URL and the
// browser reuses the image instead of downloading it again. Valid for 1-2 hours.
const HOUR = 60 * 60 * 1000;

const sign = (key: string) =>
  getSignedUrl(r2, new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }), {
    signingDate: new Date(Math.floor(Date.now() / HOUR) * HOUR),
    expiresIn: 7200,
  });

export default async function AlbumDetailPage({
  params,
  searchParams,
}: AlbumPageProps) {
  const { eventId, albumId } = await params;
  const { error } = await searchParams;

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
    select: {
      title: true,
      sheetWidthIn: true,
      sheetHeightIn: true,
      shareToken: true,
      publishedAt: true,
      linkExpiresAt: true,
      publishedSnapshot: true,
      event: { select: { studio: { select: { name: true } } } },
    },
  });

  if (!album) notFound();

  // Page order, crops, look and music live in the draft store
  const draft = await readDraft(albumId);

  const folder = await prisma.folder.findFirst({
    where: { eventId, type: "album", name: albumId, deletedAt: null },
    select: {
      id: true,
      images: {
        select: {
          id: true,
          fileName: true,
          processingStatus: true,
          optimizedKey: true,
          thumbnailKey: true,
          createdAt: true,
          processingStartedAt: true,
        },
      },
    },
  });

  // The saved page order, then new uploads in file name order
  const images = orderSpreads(folder?.images ?? [], draft.spreadOrder);

  const [spreads, musicUrl] = await Promise.all([
    Promise.all(
      images.map(async (image) => ({
        id: image.id,
        fileName: image.fileName,
        status: image.processingStatus,
        url: image.optimizedKey ? await sign(image.optimizedKey) : null,
        thumbnail: image.thumbnailKey ? await sign(image.thumbnailKey) : null,
        layout: draft.layouts[image.id] ?? DEFAULT_LAYOUT,
      })),
    ),
    draft.musicKey ? sign(draft.musicKey) : null,
  ]);

  const ready = spreads.filter((s) => s.url);
  const processing = spreads.some(
    (s) => s.status === "PENDING" || s.status === "PROCESSING",
  );

  // Stop auto-refreshing for images that have been waiting over 10 minutes,
  // they are stuck and need the recovery route
  const refreshAfter = Date.now() - 10 * 60 * 1000;
  const shouldRefresh = (folder?.images ?? []).some(
    (image) =>
      (image.processingStatus === "PENDING" ||
        image.processingStatus === "PROCESSING") &&
      (image.processingStartedAt ?? image.createdAt).getTime() > refreshAfter,
  );

  const snapshot = parseSnapshot(album.publishedSnapshot);
  // An unreadable snapshot counts as changed so the admin republishes it
  const hasUnpublishedChanges = Boolean(
    album.publishedAt &&
      (!snapshot || snapshotDiffersFromDraft(snapshot, { ...album, ...draft }, images)),
  );

  const live = Boolean(album.publishedAt && album.shareToken);

  return (
    // The sidebar frame already provides <main>, the background and the padding
    <div className="mx-auto w-full max-w-[1400px]">
        <Link
          href={`/album/${eventId}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All albums
        </Link>

        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
              {album.title}
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              {album.sheetHeightIn} × {album.sheetWidthIn} in,{" "}
              {album.sheetWidthIn / 2 > album.sheetHeightIn * 1.1
                ? "landscape"
                : album.sheetWidthIn / 2 >= album.sheetHeightIn * 0.9
                  ? "square"
                  : "portrait"}
              , {ready.length} {ready.length === 1 ? "spread" : "spreads"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold ${
                live
                  ? hasUnpublishedChanges
                    ? "border border-amber-500/40 bg-amber-500/10 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-300"
                  : "border border-white/10 bg-white/5 text-zinc-300"
              }`}
            >
              <span
                aria-hidden
                className={`h-2 w-2 rounded-full ${
                  live ? (hasUnpublishedChanges ? "bg-amber-400" : "bg-emerald-400") : "bg-zinc-500"
                }`}
              />
              {live ? (hasUnpublishedChanges ? "Live, changes not published" : "Live") : "Draft"}
            </span>

            {live && album.shareToken && (
              <a
                href={`/e-album/${album.shareToken}`}
                target="_blank"
                rel="noreferrer"
                className={ui.secondary}
              >
                Open client link
              </a>
            )}
            <a href="#publish" className={ui.primary}>
              {live ? "Publish changes" : "Publish"}
            </a>
          </div>
        </header>

        <div className="mt-4">
          <AlbumStudio
            upload={
              // The collapsible around this already gives the box, title and hint
              <div>
                <p className={`${ui.muted} mb-4`}>
                  Design each spread at {album.sheetHeightIn} × {album.sheetWidthIn} in.
                </p>

                {folder ? (
                  // The upload component needs this guard, which the dashboard
                  // layout normally provides
                  <UploadNavigationGuard>
                    <UploadDropzone
                      folderId={folder.id}
                      hasProcessingImages={shouldRefresh}
                    />
                  </UploadNavigationGuard>
                ) : (
                  <form
                    action={createAlbumFolder.bind(null, eventId, albumId)}
                    className="flex justify-center"
                  >
                    <button type="submit" className={ui.primary}>
                      Add pages
                    </button>
                  </form>
                )}
              </div>
            }
            studio={
              <AlbumEditor
                eventId={eventId}
                albumId={albumId}
                spreads={spreads}
                sheetSize={`${album.sheetWidthIn}x${album.sheetHeightIn}`}
                look={draft.look}
                albumTitle={album.title}
                musicUrl={musicUrl ?? undefined}
                studioName={album.event.studio?.name ?? "Studio"}
              />
            }
            music={
              <MusicCard
                eventId={eventId}
                albumId={albumId}
                musicName={draft.musicName}
                musicUrl={musicUrl}
              />
            }
            publish={
              <PublishPanel
                eventId={eventId}
                albumId={albumId}
                shareToken={album.shareToken}
                publishedAt={album.publishedAt}
                linkExpiresAt={album.linkExpiresAt}
                hasUnpublishedChanges={hasUnpublishedChanges}
                readySpreads={images.filter(isSpreadReady).length}
                processing={processing}
                error={error}
              />
            }
          />
        </div>
    </div>
  );
}
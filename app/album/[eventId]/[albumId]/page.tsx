import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ArrowLeft } from "lucide-react";

import { createAlbumFolder } from "@/actions/album-folder";
import UploadDropzone from "@/components/admin/upload-dropzone";
import UploadNavigationGuard from "@/components/admin/upload-navigation-guard";
import AlbumViewer from "@/components/album/album-viewer";
import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

interface AlbumPageProps {
  params: Promise<{ eventId: string; albumId: string }>;
}

const sign = (key: string) =>
  getSignedUrl(r2, new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }), {
    expiresIn: 3600,
  });

export default async function AlbumDetailPage({ params }: AlbumPageProps) {
  const { eventId, albumId } = await params;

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
    select: { title: true, sheetWidthIn: true, sheetHeightIn: true },
  });

  if (!album) notFound();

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
        },
      },
    },
  });

  // Spreads are ordered by file name: 01.jpg, 02.jpg, ... 10.jpg
  const images = [...(folder?.images ?? [])].sort((a, b) =>
    (a.fileName ?? "").localeCompare(b.fileName ?? "", undefined, {
      numeric: true,
    }),
  );

  const spreads = await Promise.all(
    images.map(async (image) => ({
      id: image.id,
      fileName: image.fileName,
      status: image.processingStatus,
      url: image.optimizedKey ? await sign(image.optimizedKey) : null,
      thumbnail: image.thumbnailKey ? await sign(image.thumbnailKey) : null,
    })),
  );

  const readyUrls = spreads.flatMap((s) => (s.url ? [s.url] : []));
  const processing = spreads.some(
    (s) => s.status === "PENDING" || s.status === "PROCESSING",
  );

  return (
    <main className="min-h-screen bg-zinc-950 p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          href={`/album/${eventId}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All albums
        </Link>

        <h1 className="mt-4 text-3xl font-bold">{album.title}</h1>
        <p className="mt-2 text-sm text-zinc-400">
          {album.sheetHeightIn} × {album.sheetWidthIn} in. Name your files 01,
          02, 03 to set the spread order.
        </p>

        <div className="mt-6">
          {folder ? (
            // The upload component needs this guard, which the dashboard
            // layout normally provides
            <UploadNavigationGuard>
              <UploadDropzone
                folderId={folder.id}
                hasProcessingImages={processing}
              />
            </UploadNavigationGuard>
          ) : (
            <form action={createAlbumFolder.bind(null, eventId, albumId)}>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-white px-5 text-sm font-medium text-black"
              >
                Add spreads
              </button>
            </form>
          )}
        </div>

        {spreads.length > 0 && (
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {spreads.map((spread, index) => (
              <li
                key={spread.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"
              >
                {spread.thumbnail ? (
                  <img
                    src={spread.thumbnail}
                    alt={`Spread ${index + 1}`}
                    loading="lazy"
                    className="w-full rounded-lg"
                  />
                ) : (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    {spread.status === "FAILED" ? "Failed" : "Processing…"}
                  </p>
                )}
                <p className="mt-2 truncate text-xs text-zinc-400">
                  {index + 1}. {spread.fileName}
                </p>
              </li>
            ))}
          </ol>
        )}

        {readyUrls.length > 0 && !processing && (
          <section className="mt-10 overflow-x-clip">
            <h2 className="mb-4 text-lg font-semibold">Preview</h2>
            <AlbumViewer
              spreads={readyUrls}
              coverUrl={readyUrls[0]}
              sheetWidth={album.sheetWidthIn}
              sheetHeight={album.sheetHeightIn}
            />
          </section>
        )}
      </div>
    </main>
  );
}
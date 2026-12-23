import type { Metadata } from "next";
import { notFound } from "next/navigation";

import AlbumViewer from "@/components/album/album-viewer";
import { findLiveAlbum } from "@/lib/album-share";
import {
  snapshotImageKeys,
  viewerPropsFromSnapshot,
} from "@/lib/album-viewer-props";

// Always check the link when the page is opened
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "E-Album",
  robots: { index: false, follow: false },
};

interface PublicAlbumPageProps {
  params: Promise<{ token: string }>;
}

export default async function PublicAlbumPage({
  params,
}: PublicAlbumPageProps) {
  const { token } = await params;

  // Invalid, unpublished and expired links all look the same to the customer
  const live = await findLiveAlbum(token);
  if (!live) notFound();

  const { snapshot, eventName, studioName } = live;

  // Images load through the image route below, which checks the link every
  // time, so revoking or expiring a link also stops pages that are open
  const keys = snapshotImageKeys(snapshot);
  const viewer = viewerPropsFromSnapshot(
    snapshot,
    (key) => `/e-album/${token}/image/${keys.indexOf(key)}`,
    "/album-cover-pattern.jpg",
    snapshot.musicKey ? `/e-album/${token}/music` : undefined,
  );

  return (
    <main className="min-h-screen bg-black p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
            {studioName}
          </p>
          <h1 className="mt-3 break-words font-serif text-3xl font-semibold tracking-wide sm:text-5xl">
            {snapshot.title}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">{eventName}</p>
        </header>

        <section className="overflow-x-clip">
          <AlbumViewer {...viewer} />
        </section>

        <p className="mt-6 text-center text-xs text-zinc-500">
          Tap or drag a page corner, or use the arrow keys, to turn pages.
        </p>
      </div>
    </main>
  );
}

import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";

import DeleteAlbumButton from "@/components/album/delete-album-button";
import { createAlbum, deleteAlbum, renameAlbum } from "@/actions/albums";
import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface AlbumsPageProps {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ error?: string }>;
}

const field =
  "min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm text-white";
const primary = "min-h-11 rounded-xl bg-white px-5 text-sm font-medium text-black";

export default async function AlbumsPage({
  params,
  searchParams,
}: AlbumsPageProps) {
  const { eventId } = await params;
  const { error } = await searchParams;

  // This page sits outside the dashboard layout, so it does its own checks
  const token = (await cookies()).get("auth-token")?.value;
  const session = token ? await verifyAuthToken(token) : null;

  if (!session || session.role !== "admin" || !session.studioId) {
    redirect("/login");
  }

  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      studioId: session.studioId,
      deletedAt: null,
      studio: { isActive: true },
    },
    select: {
      name: true,
      clientName: true,
      albums: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          sheetWidthIn: true,
          sheetHeightIn: true,
          publishedAt: true,
          _count: { select: { pages: true } },
        },
      },
    },
  });

  if (!event) notFound();

  return (
    <main className="min-h-screen bg-zinc-950 p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          href={`/events/${eventId}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to event
        </Link>

        <header className="mt-4">
          <h1 className="text-3xl font-bold">E-Albums</h1>
          <p className="mt-2 text-zinc-400">
            {event.name}, for {event.clientName}
          </p>
        </header>

        <form
          action={createAlbum.bind(null, eventId)}
          className="mt-8 flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:flex-row"
        >
          <input
            name="title"
            required
            maxLength={60}
            aria-label="Album title"
            placeholder="Album title, e.g. Marriage"
            className={`${field} flex-1`}
          />
          <select name="size" aria-label="Sheet size" className={field}>
            <option value="36x12">12 × 36</option>
            <option value="30x12">12 × 30</option>
            <option value="24x12">12 × 24</option>
          </select>
          <button type="submit" className={primary}>
            Create album
          </button>
        </form>

        {error === "duplicate" && (
          <p role="alert" className="mt-3 text-sm text-red-400">
            This event already has an album with that name.
          </p>
        )}

        {event.albums.length === 0 ? (
          <section className="mt-6 flex flex-col items-center rounded-2xl border border-zinc-800 px-6 py-16 text-center">
            <BookOpen className="h-10 w-10 text-zinc-500" aria-hidden />
            <h2 className="mt-4 text-lg font-semibold">No albums yet</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Create one above, such as Marriage or Reception.
            </p>
          </section>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {event.albums.map((album) => (
              <li
                key={album.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <h2 className="break-words text-lg font-semibold">
                  <Link href={`/album/${eventId}/${album.id}`} className="underline">
                          {album.title}
                        </Link>
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {album.sheetHeightIn} × {album.sheetWidthIn} in,{" "}
                  {album._count.pages} spreads,{" "}
                  {album.publishedAt ? "Published" : "Draft"}
                </p>

                <details className="mt-4">
                  <summary className="min-h-11 cursor-pointer py-3 text-sm text-zinc-300">
                    Rename
                  </summary>
                  <form
                    action={renameAlbum.bind(null, eventId, album.id)}
                    className="flex gap-2"
                  >
                    <input
                      name="title"
                      required
                      maxLength={60}
                      defaultValue={album.title}
                      aria-label="New title"
                      className={`${field} min-w-0 flex-1`}
                    />
                    <button type="submit" className={primary}>
                      Save
                    </button>
                  </form>
                </details>

                {!album.publishedAt && (
                  <details>
                    <summary className="min-h-11 cursor-pointer py-3 text-sm text-red-400">
                      Delete
                    </summary>
                    <p className="text-sm text-zinc-400">
                      This removes the album. Photos are kept.
                    </p>
                    <form action={deleteAlbum.bind(null, eventId, album.id)}>
                      <DeleteAlbumButton title={album.title} />
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
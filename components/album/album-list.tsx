import { BookOpen, Plus } from "lucide-react";

import { createAlbum } from "@/actions/albums";
import AlbumCard from "@/components/album/album-card";
import { ui } from "@/components/album/album-ui";
import ByOwner from "@/components/album/by-owner";
import { FORMATS } from "@/lib/album-layout";
import { listAlbumParents } from "@/lib/album-parent";
import { prisma } from "@/lib/prisma";

export type { AlbumListItem } from "@/components/album/album-card";
import type { AlbumListItem } from "@/components/album/album-card";

const ERRORS: Record<string, string> = {
  duplicate: "An album with that title already exists here.",
};

type Parent = { id: string; name: string };

function NewAlbum({ eventId, parent }: { eventId: string; parent?: Parent }) {
  const heading = `new-album-${parent?.id ?? "event"}`;

  return (
    <section aria-labelledby={heading} className={ui.panel}>
      <h2 id={heading} className="text-xl font-semibold tracking-tight">
        {parent ? `New album for ${parent.name}` : "New album"}
      </h2>
      <p className={`${ui.muted} mt-1`}>
        Pick a title and a sheet size. You add the spreads in the studio.
      </p>

      <form action={createAlbum.bind(null, eventId)} className="mt-5 flex flex-col gap-3 sm:flex-row">
        {parent && <input type="hidden" name="parentId" value={parent.id} />}
        <input
          name="title"
          required
          maxLength={60}
          placeholder="Album title, e.g. Marriage"
          aria-label="Album title"
          className={`${ui.input} min-h-12 flex-1`}
        />
        <select
          name="size"
          aria-label="Album format"
          defaultValue="36x12"
          className={`${ui.input} min-h-12 sm:w-64`}
        >
          {FORMATS.map((f) => (
            <option key={f.size} value={f.size}>
              {f.label}, {f.size.split("x").reverse().join(" × ")} in
            </option>
          ))}
        </select>
        <button type="submit" className={`${ui.primary} min-h-12`}>
          <Plus className="h-4 w-4" aria-hidden />
          Create album
        </button>
      </form>
    </section>
  );
}

function Albums({
  eventId,
  albums,
  title,
}: {
  eventId: string;
  albums: AlbumListItem[];
  title: string;
}) {
  return (
    <section aria-label={title}>
      <div className="mb-4 flex items-baseline gap-2.5">
        <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
        <span className={ui.muted}>{albums.length}</span>
      </div>

      {albums.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-14 text-center">
          <BookOpen className="h-8 w-8 text-zinc-400" aria-hidden />
          <p className="mt-3 font-medium">No albums yet</p>
          <p className={`${ui.muted} mt-1 max-w-sm`}>
            Create the first album above, then upload your finished spreads in the studio.
          </p>
        </div>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {albums.map((album) => (
            <li key={album.id}>
              <AlbumCard eventId={eventId} album={album} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function AlbumList({
  eventId,
  albums,
  error,
}: {
  eventId: string;
  albums: AlbumListItem[];
  error?: string;
}) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { galleryMode: true },
  });

  const alert = error && ERRORS[error] && (
    <p role="alert" className="text-sm text-red-400">
      {ERRORS[error]}
    </p>
  );

  if (event?.galleryMode !== "bride_groom") {
    return (
      <div className="grid gap-6">
        <NewAlbum eventId={eventId} />
        {alert}
        <Albums eventId={eventId} albums={albums} title="Your albums" />
      </div>
    );
  }

  const [parents, folders] = await Promise.all([
    listAlbumParents(eventId),
    prisma.folder.findMany({
      where: { eventId, type: "album", deletedAt: null },
      select: { name: true, parentId: true },
    }),
  ]);

  // An album's hidden folder is named after the album and sits under its owner
  const ownerOf = new Map(folders.map((folder) => [folder.name, folder.parentId]));
  // Each owner has a separate view: /album/<event>?folder=<Bride or Groom id>,
  // opened by the E-Album button inside that folder
  const views = Object.fromEntries(
    parents.map((parent) => [
      parent.id,
      <div key={parent.id} className="grid gap-6">
        <NewAlbum eventId={eventId} parent={parent} />
        {alert}
        <Albums
          eventId={eventId}
          albums={albums.filter((album) => ownerOf.get(album.id) === parent.id)}
          title={`${parent.name}'s albums`}
        />
      </div>,
    ]),
  );

  return <ByOwner views={views} redirectTo={`/events/${eventId}`} />;
}
import { BookOpen, Plus } from "lucide-react";

import { createAlbum } from "@/actions/albums";
import AlbumCard from "@/components/album/album-card";
import { ui } from "@/components/album/album-ui";
import { FORMATS } from "@/lib/album-layout";

export type { AlbumListItem } from "@/components/album/album-card";
import type { AlbumListItem } from "@/components/album/album-card";

const ERRORS: Record<string, string> = {
  duplicate: "This event already has an album with that title.",
};

export default function AlbumList({
  eventId,
  albums,
  error,
}: {
  eventId: string;
  albums: AlbumListItem[];
  error?: string;
}) {
  return (
    <div className="grid gap-6">
      <section aria-labelledby="new-album-heading" className={ui.panel}>
        <h2 id="new-album-heading" className="text-xl font-semibold tracking-tight">
          New album
        </h2>
        <p className={`${ui.muted} mt-1`}>
          Pick a title and a sheet size. You add the spreads in the studio.
        </p>

        <form action={createAlbum.bind(null, eventId)} className="mt-5 flex flex-col gap-3 sm:flex-row">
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

        {error && ERRORS[error] && (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {ERRORS[error]}
          </p>
        )}
      </section>

      <section aria-labelledby="albums-heading">
        <div className="mb-4 flex items-baseline gap-2.5">
          <h2 id="albums-heading" className="text-[22px] font-bold tracking-tight">
            Your albums
          </h2>
          <span className={ui.muted}>{albums.length}</span>
        </div>

        {albums.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-14 text-center">
            <BookOpen className="h-8 w-8 text-zinc-400" aria-hidden />
            <p className="mt-3 font-medium">No albums yet</p>
            <p className={`${ui.muted} mt-1 max-w-sm`}>
              Create the first album for this event above, then upload your finished spreads in the studio.
            </p>
          </div>
        ) : (
          <ul className="grid items-start gap-5 md:grid-cols-2">
            {albums.map((album) => (
              <li key={album.id}>
                <AlbumCard eventId={eventId} album={album} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

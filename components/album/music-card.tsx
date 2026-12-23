"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Music, Trash2, Upload } from "lucide-react";

import {
  prepareMusicUpload,
  removeAlbumMusic,
  saveAlbumMusic,
} from "@/actions/album-editor";
import { ui } from "@/components/album/album-ui";
import {
  MUSIC_ACCEPT,
  MUSIC_MAX_BYTES,
  MUSIC_TYPES,
} from "@/lib/album-music";

interface MusicCardProps {
  eventId: string;
  albumId: string;
  musicName: string | null;
  musicUrl: string | null; // short-lived link, only for the preview player
}

export default function MusicCard({
  eventId,
  albumId,
  musicName,
  musicUrl,
}: MusicCardProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);

    if (
      !(MUSIC_TYPES as readonly string[]).includes(file.type) ||
      file.size > MUSIC_MAX_BYTES
    ) {
      setError("Choose an MP3, M4A, AAC, WAV or OGG file up to 15 MB.");
      return;
    }

    setBusy(true);
    try {
      const prepared = await prepareMusicUpload(
        eventId,
        albumId,
        file.type,
        file.size,
      );
      if (!prepared.ok) throw new Error(prepared.message);

      const sent = await fetch(prepared.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!sent.ok) throw new Error("The upload to storage failed.");

      const saved = await saveAlbumMusic(eventId, albumId, prepared.key, file.name);
      if (!saved.ok) throw new Error(saved.message);

      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    if (!window.confirm("Remove the music from this album?")) return;

    setBusy(true);
    const result = await removeAlbumMusic(eventId, albumId);
    setBusy(false);

    if (result.ok) router.refresh();
    else setError(result.message);
  }

  return (
    <section
      aria-labelledby="music-heading"
      className={`${ui.card} @container`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-4 @2xl:grid-cols-[repeat(2,minmax(0,1fr))] @2xl:gap-6">
      <div>
      <h2 id="music-heading" className="flex items-center gap-2 text-lg font-semibold">
        <Music className="h-5 w-5 text-zinc-400" aria-hidden />
        Background music
      </h2>
      <p className="mt-1 text-sm text-zinc-400">
        Plays while customers view the album. They can turn it off with the
        music button. Use music you have the right to share.
      </p>
      </div>

      <div className="min-w-0">

      {musicName && musicUrl ? (
        <div className="rounded-2xl border border-white/10 bg-[#0c0c0e] p-3">
          <p className="truncate text-sm font-medium">{musicName}</p>
          <audio controls preload="none" src={musicUrl} className="mt-2 w-full" />
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-white/15 p-4 text-center text-sm text-zinc-500">
          No music added.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-3">
        <input
          ref={input}
          type="file"
          accept={MUSIC_ACCEPT}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className={`${ui.secondary} flex-1 whitespace-nowrap`}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Upload className="h-4 w-4" aria-hidden />
          )}
          {busy ? "Working…" : musicName ? "Replace music" : "Add music"}
        </button>

        {musicName && (
          <button
            type="button"
            disabled={busy}
            onClick={remove}
            className={ui.danger}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Remove
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      )}
      </div>
      </div>
    </section>
  );
}

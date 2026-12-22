"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useFormStatus } from "react-dom";

import { deleteAlbum, renameAlbum } from "@/actions/albums";
import { ui } from "@/components/album/album-ui";

export type AlbumListItem = {
  id: string;
  title: string;
  sheetWidthIn: number;
  sheetHeightIn: number;
  spreads: number;
  published: boolean;
  coverUrl?: string | null; // thumbnail of the first spread
  shareToken?: string | null; // lets a live card link to the customer's album
  publishedAt?: string | null; // ISO dates, so they can cross to the browser
  linkExpiresAt?: string | null;
  hasUnpublishedChanges?: boolean;
};

type Mode = "view" | "rename" | "delete";

const small = "min-h-10 rounded-xl px-3.5";
const danger =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-[#1a0f10] px-3.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#1a0f10]";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

const shape = (width: number, height: number) =>
  width / 2 > height * 1.1 ? "landscape" : width / 2 >= height * 0.9 ? "square" : "portrait";

function Submit({ children, pending, className }: { children: React.ReactNode; pending: string; className: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button type="submit" disabled={busy} className={className}>
      {busy ? pending : children}
    </button>
  );
}

export default function AlbumCard({ eventId, album }: { eventId: string; album: AlbumListItem }) {
  const [mode, setMode] = useState<Mode>("view");
  const hint = useId();
  const live = album.published;
  const studio = `/album/${eventId}/${album.id}`;

  const status = live
    ? album.hasUnpublishedChanges
      ? { label: "Live, changes not published", tone: "bg-amber-950/80 text-amber-300", dot: "bg-amber-400" }
      : { label: "Live", tone: "bg-emerald-950/80 text-emerald-300", dot: "bg-emerald-400" }
    : { label: "Draft", tone: "border border-white/15 bg-[#09090b]/80 text-zinc-200", dot: "" };

  const line = live
    ? album.publishedAt
      ? `Published ${day(album.publishedAt)}.${album.linkExpiresAt ? ` Link works until ${day(album.linkExpiresAt)}.` : ""}`
      : "Published."
    : album.spreads === 0
      ? "Not published yet. Upload spreads in the studio."
      : "Not published yet.";

  return (
    <article
      onKeyDown={(event) => {
        if (event.key === "Escape") setMode("view");
      }}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]/80"
    >
      <Link
        href={studio}
        aria-label={`Open ${album.title} in the studio`}
        className="relative block aspect-[3/1] shrink-0 overflow-hidden bg-zinc-900"

      >
        {album.coverUrl ? (
          <span
            aria-hidden
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(album.coverUrl)})` }}
          />
        ) : (
          <span
            className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-zinc-400"
            style={{ background: "repeating-linear-gradient(135deg,#18181b 0 14px,#1d1d21 14px 28px)" }}
          >
            No spreads yet
          </span>
        )}
        <span
          aria-hidden
          className="absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 bg-gradient-to-r from-transparent via-black/25 to-transparent"
        />
        <span className={`absolute left-3.5 top-3.5 inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-bold backdrop-blur ${status.tone}`}>
          {status.dot && <span aria-hidden className={`h-2 w-2 rounded-full ${status.dot}`} />}
          {status.label}
        </span>
      </Link>

      <div className="grid flex-1 content-start gap-3.5 p-5">
        <div>
          <h3 title={album.title} className="truncate text-[22px] font-bold tracking-tight">{album.title}</h3>
          <p className={`${ui.muted} mt-1.5`}>
            {album.sheetHeightIn} × {album.sheetWidthIn} in, {shape(album.sheetWidthIn, album.sheetHeightIn)},{" "}
            {album.spreads} {album.spreads === 1 ? "spread" : "spreads"}
          </p>
        </div>
        <p className="text-[13px] text-zinc-400">{line}</p>

        {mode === "view" && (
          <>
            <div className="flex flex-wrap gap-2">
              <Link href={studio} className={`${ui.primary} ${small}`}>
                Open studio
              </Link>
              {live && album.shareToken && (
                <a href={`/e-album/${album.shareToken}`} target="_blank" rel="noreferrer" className={`${ui.secondary} ${small}`}>
                  View album
                </a>
              )}
              <button type="button" onClick={() => setMode("rename")} className={`${ui.secondary} ${small}`}>
                Rename
              </button>
              <button
                type="button"
                aria-describedby={live ? hint : undefined}
                onClick={() => setMode("delete")}
                className={danger}
              >
                Delete
              </button>
            </div>
            {live && (
              <p id={hint} className="text-xs text-zinc-400">
                This album is live. Deleting it also switches off its customer link.
              </p>
            )}
          </>
        )}

        {mode === "rename" && (
          <form action={renameAlbum.bind(null, eventId, album.id)} className="grid gap-2">
            <label className="text-[13px] font-semibold text-zinc-400" htmlFor={`rename-${album.id}`}>
              New title
            </label>
            <input
              id={`rename-${album.id}`}
              name="title"
              required
              maxLength={60}
              defaultValue={album.title}
              autoFocus
              className={ui.input}
            />
            <div className="flex flex-wrap gap-2">
              <Submit pending="Saving…" className={`${ui.primary} ${small}`}>
                Save title
              </Submit>
              <button type="button" onClick={() => setMode("view")} className={`${ui.secondary} ${small}`}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {mode === "delete" && (
          <form
            action={deleteAlbum.bind(null, eventId, album.id)}
            role="alertdialog"
            aria-label={`Delete ${album.title}`}
            className="grid gap-3 rounded-2xl border border-red-500/40 bg-[#1a0f10] p-4"
          >
            <p className="text-sm leading-relaxed text-red-200">
              <strong>Delete &ldquo;{album.title}&rdquo;?</strong> Its {album.spreads}{" "}
              {album.spreads === 1 ? "spread" : "spreads"} and music are removed for good.
              {live && " Its customer link stops working right away."} This can&apos;t be undone.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" autoFocus onClick={() => setMode("view")} className={`${ui.secondary} ${small}`}>
                Keep album
              </button>
              <Submit
                pending="Deleting…"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-600 bg-red-600 px-3.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-60"
              >
                Delete album
              </Submit>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
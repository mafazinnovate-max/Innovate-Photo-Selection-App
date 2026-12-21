"use client";

export default function DeleteAlbumButton({ title }: { title: string }) {
  return (
    <button
      type="submit"
      className="mt-3 inline-flex min-h-11 items-center rounded-2xl border border-red-500/30 bg-red-500/10 px-5 text-sm font-medium text-red-300 transition hover:bg-red-500/20"
      onClick={(event) => {
        if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      Delete album
    </button>
  );
}

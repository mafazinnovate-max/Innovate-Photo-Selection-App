"use client";

export default function DeleteAlbumButton({ title }: { title: string }) {
  return (
    <button
      type="submit"
      className="mt-3 min-h-11 rounded-xl bg-red-600 px-5 text-sm font-medium"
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
// Shown for invalid, unpublished and expired links alike, so nothing about
// the album is revealed to someone without a working link
export default function AlbumLinkUnavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-center text-white">
      <div className="max-w-md">
        <h1 className="text-2xl font-bold">This album link is not available</h1>
        <p className="mt-3 text-sm text-zinc-400">
          The link may have expired or been switched off. Please ask your
          photographer for a new link.
        </p>
      </div>
    </main>
  );
}

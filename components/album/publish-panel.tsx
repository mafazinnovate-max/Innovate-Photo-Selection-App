import {
  publishAlbum,
  resetAlbumLink,
  unpublishAlbum,
} from "@/actions/album-publish";
import ConfirmButton from "@/components/album/confirm-button";
import { ui } from "@/components/album/album-ui";
import ShareLink from "@/components/album/share-link";
import { EXPIRY_CHOICES, isLinkExpired } from "@/lib/album-share";

type PublishPanelProps = {
  eventId: string;
  albumId: string;
  shareToken: string | null;
  publishedAt: Date | null;
  linkExpiresAt: Date | null;
  hasUnpublishedChanges: boolean;
  readySpreads: number;
  processing: boolean;
  error?: string;
};

const ERRORS: Record<string, string> = {
  processing: "Some spreads are still processing. Try again in a moment.",
  empty: "Upload at least one spread before publishing.",
  expiry: "Choose how long the link should work, or pick a date from today onwards.",
};

const select =
  "min-h-11 rounded-2xl border border-white/10 bg-[#0c0c0e] px-4 text-sm text-white outline-none focus:border-white/40";
const primary = ui.primary;

const date = (value: Date) =>
  value.toLocaleDateString("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

function ExpirySelect({ withKeep }: { withKeep: boolean }) {
  return (
    <select
      name="expiry"
      aria-label="Link expiry"
      defaultValue={withKeep ? "keep" : "30"}
      className={select}
    >
      {withKeep && <option value="keep">Keep current expiry</option>}
      {EXPIRY_CHOICES.map((choice) => (
        <option key={choice.value} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}

export default function PublishPanel({
  eventId,
  albumId,
  shareToken,
  publishedAt,
  linkExpiresAt,
  hasUnpublishedChanges,
  readySpreads,
  processing,
  error,
}: PublishPanelProps) {
  const live = Boolean(publishedAt && shareToken);
  const expired = live && isLinkExpired(linkExpiresAt);
  const working = live && !expired;
  // "Keep" only makes sense for a link that exists and has not expired
  const canKeep = Boolean(shareToken) && !expired;
  const canPublish = readySpreads > 0 && !processing;

  const status = working
    ? { label: "Live", tone: "bg-emerald-500/15 text-emerald-300" }
    : expired
      ? { label: "Link expired", tone: "bg-amber-500/15 text-amber-300" }
      : shareToken
        ? { label: "Unpublished", tone: "bg-zinc-700/40 text-zinc-300" }
        : { label: "Draft", tone: "bg-zinc-700/40 text-zinc-300" };

  return (
    <section
      id="publish"
      aria-labelledby="publish-heading"
      className={`${ui.card} @container scroll-mt-6`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="publish-heading" className="text-lg font-semibold">
          Publish and share
        </h2>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${status.tone}`}
        >
          {status.label}
        </span>
      </div>

      {error && ERRORS[error] && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {ERRORS[error]}
        </p>
      )}

      {/* Link on the left, publishing on the right, rows lined up */}
      <div className={`mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 ${working ? "@2xl:grid-cols-[repeat(2,minmax(0,1fr))]" : ""}`}>
        {working && shareToken && (
          <div className="min-w-0">
            <ShareLink path={`/e-album/${shareToken}`} />
            <p className="mt-2 text-xs text-zinc-400">
              Published {publishedAt && date(publishedAt)}.{" "}
              {linkExpiresAt
                ? `Link works until ${date(linkExpiresAt)}.`
                : "Link never expires."}
            </p>
          </div>
        )}

        <form
          action={publishAlbum.bind(null, eventId, albumId)}
          className="flex flex-col gap-2"
        >
          <ExpirySelect withKeep={canKeep} />
          <label className="flex flex-col gap-1 text-xs text-zinc-400">
            Or choose the expiry date
            <input
              type="date"
              name="expiryDate"
              min={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}
              className={`${select} [color-scheme:dark]`}
            />
          </label>
          <button type="submit" disabled={!canPublish} className={primary}>
            {working ? "Publish changes" : "Publish album"}
          </button>
        </form>
      </div>

      {expired && (
        <p className="mt-3 text-sm text-amber-300">
          The customer link stopped working
          {linkExpiresAt ? ` on ${date(linkExpiresAt)}` : ""}. Publish again to
          turn it back on with a new expiry.
        </p>
      )}

      {!live && shareToken && (
        <p className="mt-3 text-sm text-zinc-400">
          The customer link is switched off. Publishing again brings the same
          link back.
        </p>
      )}

      {!shareToken && (
        <p className="mt-3 text-sm text-zinc-400">
          Customers cannot see this album until you publish it.
        </p>
      )}

      {working && hasUnpublishedChanges && (
        <p
          role="status"
          className="mt-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200"
        >
          You changed the album after publishing. Customers still see the last
          published version until you publish again.
        </p>
      )}

      {!canPublish && (
        <p className="mt-2 text-xs text-zinc-400">
          {processing
            ? "Publishing is available once every spread has finished processing."
            : "Upload at least one spread to publish."}
        </p>
      )}

      {live && (
        <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-4">
          <form action={unpublishAlbum.bind(null, eventId, albumId)}>
            <ConfirmButton
              label="Unpublish"
              message="Customers will no longer be able to open this album. You can publish it again later."
            />
          </form>
          <form action={resetAlbumLink.bind(null, eventId, albumId)}>
            <ConfirmButton
              label="Reset link"
              message="The current link will stop working for good and a new one will be created. Continue?"
            />
          </form>
        </div>
      )}

      {live && (
        <p className="mt-2 text-xs text-zinc-400">
          While an album is published, its spreads and its event cannot be
          deleted.
        </p>
      )}
    </section>
  );
}

import { cloneElement, isValidElement, type ReactNode } from "react";

import { ui } from "@/components/album/album-ui";

type StudioProps = { aside?: ReactNode };

// The whole e-album admin page: one workspace (film strip, canvas, tools) with
// the music and publish cards in its right column, and the upload card
// underneath. The route still passes each piece as a slot.
export default function AlbumStudio({
  upload,
  studio,
  music,
  publish,
}: {
  upload: ReactNode; // the same upload card the selection page uses
  studio: ReactNode; // <AlbumEditor … />
  music: ReactNode; // <MusicCard … />
  publish: ReactNode; // <PublishPanel … />
}) {
  const aside = (
    <>
      {music}
      {publish}
    </>
  );
  const editor = isValidElement<StudioProps>(studio);

  return (
    <div className="grid gap-6">
      {editor ? cloneElement(studio, { aside }) : studio}
      <section aria-labelledby="upload-heading" className={ui.panel}>
        <h2 id="upload-heading" className="text-base font-semibold">
          Add spreads
        </h2>
        <p className={`${ui.muted} mb-4`}>
          One image per open spread. Name the files 01, 02, 03 to keep the order.
        </p>
        {upload}
      </section>
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { ui } from "@/components/album/album-ui";

type AlbumShellProps = {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  pills?: string[];
  backdropUrl?: string | null; // a photo, shown softly blurred like the event page
  actions?: ReactNode;
  children: ReactNode;
};

// The frame of every e-album admin page: back link, big title, details and
// one large panel, the same structure as the event page. The sidebar comes from app/album/layout.tsx.
export default function AlbumShell({
  backHref,
  backLabel,
  title,
  subtitle,
  pills = [],
  backdropUrl,
  actions,
  children,
}: AlbumShellProps) {
  return (
    <div className="album-theme relative isolate">
      {backdropUrl && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 scale-110 bg-cover bg-center opacity-25 blur-3xl"
            style={{ backgroundImage: `url(${JSON.stringify(backdropUrl)})` }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#09090b]/40 via-[#09090b]/80 to-[#09090b]"
          />
        </>
      )}

      <div className="mx-auto w-full max-w-[1200px]">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-300 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {backLabel}
        </Link>

        <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
            {subtitle && <p className="mt-3 text-base text-zinc-400">{subtitle}</p>}
            {pills.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {pills.map((pill) => (
                  <li key={pill} className={ui.pill}>
                    {pill}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </header>

        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
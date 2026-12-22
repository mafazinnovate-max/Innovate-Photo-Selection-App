"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { ui } from "@/components/album/album-ui";

// The upload card, folded away once an album has spreads. It opens only by
// the first render's choice, so an upload in progress never collapses.
export default function AlbumCollapsible({
  title,
  hint,
  initialOpen,
  children,
}: {
  title: string;
  hint: string;
  initialOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <section aria-label={title} className={ui.panel}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between gap-4 text-left"
      >
        <span>
          <span className="block text-base font-semibold">{title}</span>
          <span className={`${ui.muted} block`}>{hint}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div hidden={!open} className="mt-5">
        {children}
      </div>
    </section>
  );
}

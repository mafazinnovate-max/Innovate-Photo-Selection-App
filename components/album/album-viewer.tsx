"use client";

import { useEffect, useRef, useState } from "react";
import type { PageFlip } from "page-flip";

interface AlbumViewerProps {
  spreads: string[]; // one image per spread
  coverUrl: string;
  sheetWidth: number; // full spread, e.g. 36
  sheetHeight: number; // e.g. 12
}

const LOAD_AHEAD = 4;

export default function AlbumViewer({
  spreads,
  coverUrl,
  sheetWidth,
  sheetHeight,
}: AlbumViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<PageFlip | null>(null);
  const [page, setPage] = useState(0);

  const totalPages = spreads.length * 2 + 2; // two covers + two halves each

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let book: PageFlip | null = null;

    // page-flip moves and removes DOM nodes, so React must not manage them
    const root = document.createElement("div");
    host.appendChild(root);

    const images: { element: HTMLElement; url: string }[] = [];

    const addPage = (url: string, side: "left" | "right" | "cover") => {
      const element = document.createElement("div");
      element.dataset.density = side === "cover" ? "hard" : "soft";

      // page-flip overwrites the page's style, so the image goes on a child
      const image = document.createElement("div");
      image.style.cssText = "width:100%;height:100%;background-color:#27272a;";
      image.style.backgroundSize = side === "cover" ? "cover" : "200% 100%";
      image.style.backgroundPosition =
        side === "left" ? "left" : side === "right" ? "right" : "center";

      element.appendChild(image);
      root.appendChild(element);
      images.push({ element: image, url });
    };

    addPage(coverUrl, "cover");
    spreads.forEach((url) => {
      addPage(url, "left");
      addPage(url, "right");
    });
    addPage(coverUrl, "cover");

    const loadNear = (current: number) => {
      images.forEach(({ element, url }, index) => {
        if (Math.abs(index - current) <= LOAD_AHEAD) {
          element.style.backgroundImage = `url(${JSON.stringify(url)})`;
        }
      });
    };

    loadNear(0);
    setPage(0);

    import("page-flip").then(({ PageFlip }) => {
      if (cancelled) return;

      const ratio = sheetWidth / 2 / sheetHeight; // one page

      book = new PageFlip(root, {
        width: 600,
        height: Math.round(600 / ratio),
        size: "stretch" as never,
        minWidth: 200,
        maxWidth: 1600,
        minHeight: Math.round(200 / ratio),
        maxHeight: 1600,
        showCover: true,
        usePortrait: true,
        maxShadowOpacity: 0.4,
        mobileScrollSupport: true,
      });

      book.loadFromHTML(Array.from(root.children) as HTMLElement[]);
      book.on("flip", (event) => {
        const current = event.data as number;
        loadNear(current);
        setPage(current);
      });
      bookRef.current = book;
    });

    return () => {
      cancelled = true;
      bookRef.current = null;
      if (book) book.destroy();
      else root.remove();
    };
  }, [spreads, coverUrl, sheetWidth, sheetHeight]);

  const turn = (direction: "next" | "previous") => {
    const book = bookRef.current;
    if (!book) return;

    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (direction === "next") {
      if (instant) book.turnToNextPage();
      else book.flipNext();
    } else {
      if (instant) book.turnToPrevPage();
      else book.flipPrev();
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") turn("next");
      if (event.key === "ArrowLeft") turn("previous");
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const label =
    page === 0
      ? "Front cover"
      : page >= totalPages - 1
        ? "Back cover"
        : `Spread ${Math.ceil(page / 2)} of ${spreads.length}`;

  const button =
    "min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-40";

  return (
    <div className="w-full">
      {/* Width is capped so the whole spread also fits the screen height */}
      <div
        ref={hostRef}
        className="mx-auto w-full"
        style={{
          maxWidth: `max(400px, calc((100dvh - 9rem) * ${sheetWidth / sheetHeight}))`,
        }}
      />

      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" className={button} disabled={page === 0} onClick={() => turn("previous")}>
          Previous
        </button>
        <p aria-live="polite" className="min-w-32 text-center text-sm text-zinc-400">
          {label}
        </p>
        <button type="button" className={button} disabled={page >= totalPages - 1} onClick={() => turn("next")}>
          Next
        </button>
      </div>
    </div>
  );
}
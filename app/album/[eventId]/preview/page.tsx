
"use client";

import { useState } from "react";
import AlbumViewer from "@/components/album/album-viewer";

type Orientation = "landscape" | "portrait" | "square" | "custom";

const PRESETS: Record<
  Exclude<Orientation, "custom">,
  { width: number; height: number }
> = {
  landscape: { width: 36, height: 12 },
  portrait: { width: 12, height: 36 },
  square: { width: 12, height: 12 },
};

const COLORS = [
  "#7c2d12",
  "#14532d",
  "#1e3a8a",
  "#581c87",
  "#713f12",
];

function createSample(
  label: string,
  color: string,
  sheetWidth: number,
  sheetHeight: number
) {
  const width = 1800;
  const height = Math.round(width * (sheetHeight / sheetWidth));
  const centerY = height / 2;
  const fontSize = Math.max(18, Math.min(64, height * 0.1));
  const radius = Math.min(width, height) * 0.2;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="${color}"/>
      <circle cx="900" cy="${centerY}" r="${radius}" fill="none" stroke="white" stroke-width="12"/>
      <text x="450" y="${centerY}" font-size="${fontSize}" fill="white" text-anchor="middle">${label} left</text>
      <text x="1350" y="${centerY}" font-size="${fontSize}" fill="white" text-anchor="middle">${label} right</text>
    </svg>`
  )}`;
}

export default function AlbumPreviewPage() {
  const [orientation, setOrientation] =
    useState<Orientation>("landscape");

  const [customWidth, setCustomWidth] = useState("24");
  const [customHeight, setCustomHeight] = useState("12");

  const dimensions =
    orientation === "custom"
      ? {
          width: Math.max(1, Number(customWidth) || 1),
          height: Math.max(1, Number(customHeight) || 1),
        }
      : PRESETS[orientation];

  const spreads = COLORS.map((color, index) =>
    createSample(
      `Spread ${index + 1}`,
      color,
      dimensions.width,
      dimensions.height
    )
  );

  const cover = createSample(
    "Cover",
    "#3f3f46",
    dimensions.width,
    dimensions.height
  );

  const changeOrientation = (value: Orientation) => {
    setOrientation(value);
  };

  return (
    <main className="min-h-screen bg-zinc-950 p-4 text-white sm:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold">E-Album Preview</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Test different album dimensions and orientations.
          </p>
        </header>

        <section className="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 font-semibold">Album dimensions</h2>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["landscape", "Landscape"],
                ["portrait", "Portrait"],
                ["square", "Square"],
                ["custom", "Custom"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => changeOrientation(value)}
                aria-pressed={orientation === value}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  orientation === value
                    ? "border-amber-500 bg-amber-500/10 text-amber-400"
                    : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {orientation === "custom" && (
            <div className="mt-5 grid grid-cols-2 gap-4">
              <label className="text-sm text-zinc-300">
                Width (inches)
                <input
                  type="number"
                  min="1"
                  max="60"
                  step="1"
                  value={customWidth}
                  onChange={(event) =>
                    setCustomWidth(event.target.value)
                  }
                  className="mt-2 min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-white"
                />
              </label>

              <label className="text-sm text-zinc-300">
                Height (inches)
                <input
                  type="number"
                  min="1"
                  max="60"
                  step="1"
                  value={customHeight}
                  onChange={(event) =>
                    setCustomHeight(event.target.value)
                  }
                  className="mt-2 min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-white"
                />
              </label>
            </div>
          )}

          <div className="mt-4 rounded-xl bg-zinc-950 p-3">
            <p className="text-sm text-zinc-400">
              Selected album size
            </p>
            <p className="mt-1 text-lg font-semibold">
              {dimensions.width} × {dimensions.height} inches
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {dimensions.width > dimensions.height
                ? "Landscape format"
                : dimensions.height > dimensions.width
                  ? "Portrait format"
                  : "Square format"}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3 sm:p-5">
          <AlbumViewer
            spreads={spreads}
            coverUrl={cover}
            sheetWidth={dimensions.width}
            sheetHeight={dimensions.height}
          />
        </section>
      </div>
    </main>
  );
}

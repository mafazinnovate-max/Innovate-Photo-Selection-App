"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Minus,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

import { saveAlbumDraft } from "@/actions/album-editor";
import { deleteImages } from "@/actions/delete-images";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import AlbumViewer from "@/components/album/album-viewer";
import { ui } from "@/components/album/album-ui";
import { viewerLookFromDraft } from "@/lib/album-viewer-props";
import {
  DEFAULT_LAYOUT,
  FONTS_HREF,
  FORMATS,
  MAX_SHEET_IN,
  MIN_SHEET_IN,
  isValidSheetSize,
  sheetSizeFromPhoto,
  MAX_ZOOM,
  MIN_ZOOM,
  clampLayout,
  layerStyle,
  textLayerStyle,
  type SpreadLayout,
} from "@/lib/album-layout";
import {
  BACKGROUND_PRESETS,
  BACKGROUND_STYLES,
  DEFAULT_LOOK,
  backdropBase,
  type AlbumLook,
} from "@/lib/album-look";
import { orderSpreads } from "@/lib/album-order";

export type EditorSpread = {
  id: string;
  fileName: string | null;
  status: string;
  thumbnail: string | null;
  url: string | null; // sharp copy for the canvas
  layout: SpreadLayout; // the saved crop and text
};

interface AlbumEditorProps {
  eventId: string;
  albumId: string;
  spreads: EditorSpread[]; // in the saved page order
  sheetSize: string; // e.g. "36x12"
  look?: AlbumLook; // saved cover and background (from readDraft)
  albumTitle?: string; // offered as the cover title
  patternUrl?: string; // the default cover
  musicUrl?: string; // background music for the in-page preview
  studioName?: string; // shown above the title in the preview
  aside?: ReactNode; // music and publish cards, shown in the right column
}

type Doc = {
  size: string;
  order: string[];
  edits: Record<string, SpreadLayout>;
  look: AlbumLook;
};
type Tool = "photo" | "cover" | "back" | "background" | "format";
type Stage = "pages" | "cover" | "back";

const TOOLS: { id: Tool; label: string; Icon: typeof ImageIcon }[] = [
  { id: "photo", label: "Photo", Icon: ImageIcon },
  { id: "cover", label: "Opening cover", Icon: BookOpen },
  { id: "back", label: "End cover", Icon: BookOpen },
  { id: "background", label: "Backdrop", Icon: Palette },
  { id: "format", label: "Format", Icon: LayoutTemplate },
];

const NUDGE = 0.01;
const SPREADS_PER_GROUP = 24; // spreads shown at once in the grid below the canvas

const tool =
  "inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1c1c20] px-3 text-sm text-zinc-200 transition hover:bg-[#26262b] disabled:opacity-30 disabled:hover:bg-[#1c1c20]";
const active = "!border-white !bg-white !text-black hover:!bg-white";

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

// Page buttons for the spread grid: 1 … 4 5 6 … 9
const pagerList = (current: number, total: number): (number | "gap")[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const keep = Array.from(
    new Set([0, total - 1, current - 1, current, current + 1].filter((n) => n >= 0 && n < total)),
  ).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  keep.forEach((n, i) => {
    if (i > 0 && n - keep[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
};

// ---------------------------------------------------------------------------
// Canvas: the page you are editing. Drag the photo to move it. Any text saved
// earlier is shown as it is, but it cannot be edited here.
// ---------------------------------------------------------------------------

function Canvas({
  url,
  layout,
  ratio,
  fold,
  onChange,
}: {
  url: string | null;
  layout: SpreadLayout;
  ratio: number;
  fold: boolean; // a spread has a fold in the middle, a cover does not
  onChange: (next: SpreadLayout, tag: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const latest = useRef({ layout, onChange });
  const [grabbing, setGrabbing] = useState(false);

  useEffect(() => {
    latest.current = { layout, onChange };
  });

  // React listens to wheel events passively, so Ctrl + scroll needs its own
  useEffect(() => {
    const element = frame.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();

      const { layout: current, onChange: change } = latest.current;
      const step = Math.max(-10, Math.min(10, event.deltaY));
      change(
        clampLayout({ ...current, zoom: current.zoom * Math.exp(-step * 0.01) }),
        "zoom",
      );
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const move = useCallback((event: PointerEvent) => {
    const current = drag.current;
    const rect = frame.current?.getBoundingClientRect();
    if (!current || !rect) return;

    const { layout: now, onChange: change } = latest.current;
    change(
      clampLayout({
        ...now,
        x: current.x + (event.clientX - current.px) / rect.width,
        y: current.y + (event.clientY - current.py) / rect.height,
      }),
      "photo",
    );
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!url) return;
    frame.current?.focus({ preventScroll: true });
    drag.current = { px: event.clientX, py: event.clientY, x: layout.x, y: layout.y };
    setGrabbing(true);

    const up = () => {
      drag.current = null;
      setGrabbing(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? NUDGE * 5 : NUDGE;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };

    if (arrows[event.key]) {
      event.preventDefault();
      const [dx, dy] = arrows[event.key];
      onChange(clampLayout({ ...layout, x: layout.x + dx, y: layout.y + dy }), "photo");
    } else if (event.key === "+" || event.key === "=") {
      onChange(clampLayout({ ...layout, zoom: layout.zoom + 0.1 }), "zoom");
    } else if (event.key === "-") {
      onChange(clampLayout({ ...layout, zoom: layout.zoom - 0.1 }), "zoom");
    }
  }

  return (
    <div
      ref={frame}
      tabIndex={0}
      role="application"
      aria-label="Page canvas. Drag the photo to move it. Arrow keys move it, plus and minus zoom."
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="relative w-full touch-none select-none overflow-hidden rounded-none bg-zinc-800 shadow-[0_25px_60px_rgba(0,0,0,0.6)] outline-none ring-1 ring-white/10 focus-visible:ring-2 focus-visible:ring-white"
      style={{
        aspectRatio: ratio,
        containerType: "size",
        cursor: url ? (grabbing ? "grabbing" : "grab") : "default",
      }}
    >
      {url ? (
        <div className="absolute inset-0" style={layerStyle(url, layout)} />
      ) : (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
          This page is still processing
        </p>
      )}

      {layout.texts.map((layer) => (
        <div key={layer.id} aria-hidden style={{ ...textLayerStyle(layer), pointerEvents: "none" }}>
          {layer.text}
        </div>
      ))}

      {fold && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-white/50"
        />
      )}

      {fold && (
        <>
          <span aria-hidden className="pointer-events-none absolute bottom-2 left-3 rounded bg-black/60 px-2 py-0.5 text-[11px] text-white/80">
            Left page
          </span>
          <span aria-hidden className="pointer-events-none absolute bottom-2 right-3 rounded bg-black/60 px-2 py-0.5 text-[11px] text-white/80">
            Right page
          </span>
        </>
      )}
    </div>
  );
}

// A small tile used to pick a photo for the cover or the backdrop
function Tile({
  selected,
  label,
  onClick,
  children,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.97 }}
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      className={`relative aspect-[3/2] overflow-hidden rounded-xl bg-zinc-800 ring-2 transition ${
        selected ? "ring-white" : "ring-transparent hover:ring-white/30"
      }`}
    >
      {children}
    </motion.button>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-2 mt-5 text-sm font-medium text-zinc-300 first:mt-0">
    {children}
  </h3>
);

export default function AlbumEditor({
  eventId,
  albumId,
  spreads,
  sheetSize,
  look: savedLook,
  albumTitle,
  patternUrl = "/album-cover-pattern.jpg",
  musicUrl,
  studioName,
  aside,
}: AlbumEditorProps) {
  const router = useRouter();

  const [doc, setDoc] = useState<Doc>(() => ({
    size: sheetSize,
    order: spreads.map((s) => s.id),
    edits: {},
    look: savedLook ?? DEFAULT_LOOK,
  }));
  const docRef = useRef(doc);
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const lastEdit = useRef({ tag: "", at: 0 });
  const [, bump] = useState(0);

  const [activeTool, setActiveTool] = useState<Tool>("photo");
  const [stage, setStage] = useState<Stage>("pages");
  const [pageId, setPageId] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [saving, startSaving] = useTransition();
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "attention">("all");
  const [gridPage, setGridPage] = useState(0);
  const [customW, setCustomW] = useState(() => sheetSize.split("x")[0] ?? "");
  const [customH, setCustomH] = useState(() => sheetSize.split("x")[1] ?? "");
  // Multi-select delete: pick spreads in the grid, then confirm in a dialog
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Every change goes through here, so undo and redo see it. Changes with the
  // same tag in quick succession (one drag, one slider move) are one step.
  const update = useCallback((fn: (d: Doc) => Doc, tag = "") => {
    const prev = docRef.current;
    const next = fn(prev);
    if (next === prev) return;

    const now = Date.now();
    const joined = tag && lastEdit.current.tag === tag && now - lastEdit.current.at < 800;
    if (!joined) {
      past.current.push(prev);
      if (past.current.length > 100) past.current.shift();
    }
    lastEdit.current = { tag, at: now };
    future.current = [];
    docRef.current = next;
    setDoc(next);
    setMessage(null);
    bump((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(docRef.current);
    docRef.current = prev;
    lastEdit.current = { tag: "", at: 0 };
    setDoc(prev);
    bump((n) => n + 1);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(docRef.current);
    docRef.current = next;
    lastEdit.current = { tag: "", at: 0 };
    setDoc(next);
    bump((n) => n + 1);
  }, []);

  // New uploads join at the end, deleted images drop out
  const ordered = orderSpreads(spreads, doc.order);
  const layoutOf = (spread: EditorSpread) => doc.edits[spread.id] ?? spread.layout;

  // A photo used only as the cover is not also a page (the server applies the
  // same rule, unless it is the only photo)
  const coverImage = spreads.find((s) => s.id === doc.look.cover.imageId) ?? null;
  const hiddenIds = new Set(
    [doc.look.cover, doc.look.backCover].flatMap((c) => (c.coverOnly && c.imageId ? [c.imageId] : [])),
  );
  const filtered = ordered.filter((s) => !hiddenIds.has(s.id));
  const shown = filtered.length > 0 ? filtered : ordered;

  const sendLook = savedLook !== undefined || JSON.stringify(doc.look) !== JSON.stringify(DEFAULT_LOOK);
  const savedKey = JSON.stringify([sheetSize, spreads.map((s) => [s.id, s.layout]), savedLook ?? DEFAULT_LOOK]);
  const currentKey = JSON.stringify([doc.size, ordered.map((s) => [s.id, layoutOf(s)]), doc.look]);
  const dirty = currentKey !== savedKey;

  const current = shown.find((s) => s.id === pageId) ?? shown[0];
  const index = current ? shown.indexOf(current) : -1;

  const [sheetWidth, sheetHeight] = doc.size.split("x").map(Number);
  const spreadRatio = sheetWidth / sheetHeight;
  const onBack = stage === "back";
  const onCover = stage === "cover" || onBack;
  const ratio = onCover ? spreadRatio / 2 : spreadRatio;

  const coverUrl = coverImage?.url ?? patternUrl;
  const backImage = spreads.find((s) => s.id === doc.look.backCover.imageId) ?? null;
  const backUrl = backImage?.url ?? coverUrl; // no photo chosen = same as the front
  const canvasUrl = onBack ? backUrl : onCover ? coverUrl : (current?.url ?? null);
  const layout = onBack
    ? doc.look.backCover.layout
    : onCover
      ? doc.look.cover.layout
      : current
        ? layoutOf(current)
        : DEFAULT_LAYOUT;

  const formats: readonly { size: string; label: string }[] = FORMATS.some((f) => f.size === doc.size)
    ? FORMATS
    : [...FORMATS, { size: doc.size, label: `${sheetHeight} × ${sheetWidth}` }];

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Change the crop or text of whatever the canvas shows
  const change = useCallback(
    (next: SpreadLayout, tag: string) => {
      if (onBack) {
        update((d) => ({ ...d, look: { ...d.look, backCover: { ...d.look.backCover, layout: next } } }), tag);
      } else if (onCover) {
        update((d) => ({ ...d, look: { ...d.look, cover: { ...d.look.cover, layout: next } } }), tag);
      } else if (current) {
        update((d) => ({ ...d, edits: { ...d.edits, [current.id]: next } }), tag);
      }
    },
    [onCover, onBack, current, update],
  );

  const setLook = (fn: (look: AlbumLook) => AlbumLook, tag: string) =>
    update((d) => ({ ...d, look: fn(d.look) }), tag);

  function move(from: number, to: number) {
    if (to < 0 || to >= shown.length || to === from) return;
    const ids = shown.map((s) => s.id);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    // keep a cover-only photo where it was, at the end
    const rest = ordered.filter((s) => !ids.includes(s.id)).map((s) => s.id);
    update((d) => ({ ...d, order: [...ids, ...rest] }));
  }

  function save() {
    startSaving(async () => {
      const result = await saveAlbumDraft(eventId, albumId, {
        size: doc.size,
        items: ordered.map((spread) => ({ imageId: spread.id, ...layoutOf(spread) })),
        ...(sendLook ? { look: doc.look } : {}),
      });

      if (result.ok) {
        setMessage({ text: "Saved. The preview below is updated.", error: false });
        router.refresh();
      } else {
        setMessage({ text: result.message, error: true });
      }
    });
  }

  // Selected ids that still exist (a refresh can drop deleted photos)
  const selectedIds = spreads.filter((s) => selected.has(s.id)).map((s) => s.id);

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  // Opens the warning dialog. Nothing is deleted until the person confirms.
  function askDelete(ids: string[]) {
    if (ids.length > 0) setConfirmIds(ids);
  }

  async function confirmDelete() {
    if (!confirmIds || deleting) return;

    const ids = confirmIds;
    setDeleting(true);
    const result = await deleteImages(ids);
    setDeleting(false);
    setConfirmIds(null);

    if (result.success) {
      toast.success(ids.length === 1 ? "Photo deleted." : `${ids.length} photos deleted.`);
      stopSelecting();
      router.refresh();
    } else {
      toast.error(
        "Could not delete the photos. If any of them are in the live album, unpublish it first.",
      );
    }
  }

  // Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y, Ctrl+S, like every editor
  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable='true']")) return;
    if (!event.ctrlKey && !event.metaKey) return;

    const key = event.key.toLowerCase();
    if (key === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (key === "y") {
      event.preventDefault();
      redo();
    } else if (key === "s") {
      event.preventDefault();
      if (dirty && !saving) save();
    }
  }

  const selectTool = (id: Tool) => {
    setActiveTool(id);
    if (id === "cover") setStage("cover");
    if (id === "back") setStage("back");
  };

  const backdrop = doc.look.background;
  const backdropImage =
    backdrop.mode === "image" ? spreads.find((s) => s.id === backdrop.imageId)?.thumbnail : null;
  const thumbs = spreads.filter((s) => s.thumbnail || s.url);

  const photoPanel = (
    <>
      <Heading>Zoom</Heading>
      <div className="flex items-center gap-2">
        <button type="button" className={tool} aria-label="Zoom out" disabled={layout.zoom <= MIN_ZOOM} onClick={() => change(clampLayout({ ...layout, zoom: layout.zoom - 0.1 }), "zoom")}>
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <input
          type="range"
          min={MIN_ZOOM * 100}
          max={MAX_ZOOM * 100}
          value={Math.round(layout.zoom * 100)}
          onChange={(e) => change(clampLayout({ ...layout, zoom: Number(e.target.value) / 100 }), "zoom")}
          aria-label="Zoom"
          className="h-10 min-w-0 flex-1 accent-white"
        />
        <button type="button" className={tool} aria-label="Zoom in" disabled={layout.zoom >= MAX_ZOOM} onClick={() => change(clampLayout({ ...layout, zoom: layout.zoom + 0.1 }), "zoom")}>
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        <span className="w-12 text-right text-sm tabular-nums text-zinc-400">{Math.round(layout.zoom * 100)}%</span>
      </div>

      <Heading>Fit</Heading>
      <div role="group" aria-label="Photo fit" className="grid grid-cols-2 gap-2">
        {(["fill", "fit"] as const).map((fit) => (
          <button key={fit} type="button" aria-pressed={layout.fit === fit} onClick={() => change(clampLayout({ ...layout, fit }), "fit")} className={`${tool} ${layout.fit === fit ? active : ""}`}>
            {fit === "fill" ? "Fill page" : "Whole photo"}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`${tool} mt-3 w-full`}
        onClick={() => change({ ...DEFAULT_LAYOUT, texts: layout.texts }, "reset")}
        disabled={layout.zoom === 1 && layout.x === 0 && layout.y === 0 && layout.fit === "fill"}
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        Reset photo
      </button>
      <p className="mt-4 text-xs leading-relaxed text-zinc-400">
        Drag the photo to move it. Ctrl + scroll or + and − zoom. Arrow keys nudge.
      </p>
      {layout.texts.length > 0 && (
        <div className="mt-4 rounded-xl border border-white/10 bg-[#0c0c0e] p-3">
          <p className="text-xs leading-relaxed text-zinc-300">
            This page still has text saved earlier. It can no longer be edited here.
          </p>
          <button type="button" className={`${tool} mt-2 w-full`} onClick={() => change({ ...layout, texts: [] }, "clear-text")}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Remove this text
          </button>
        </div>
      )}
    </>
  );

  const coverPanel = (
    <>
      <Heading>Opening cover photo</Heading>
      <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1">
        <Tile
          selected={!doc.look.cover.imageId}
          label="Default pattern cover"
          onClick={() => setLook((l) => ({ ...l, cover: { ...l.cover, imageId: null, coverOnly: false } }), "cover")}
        >
          <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(patternUrl)})` }} />
          <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-[11px]">Pattern</span>
        </Tile>
        {thumbs.map((s) => (
          <Tile
            key={s.id}
            selected={doc.look.cover.imageId === s.id}
            label={`Use ${s.fileName ?? "this photo"} as the cover`}
            onClick={() => setLook((l) => ({ ...l, cover: { ...l.cover, imageId: s.id } }), "cover")}
          >
            <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(s.thumbnail ?? s.url)})` }} />
          </Tile>
        ))}
      </div>

      {coverImage && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#0c0c0e] p-3 text-sm">
          <input
            type="checkbox"
            checked={doc.look.cover.coverOnly}
            onChange={(e) => setLook((l) => ({ ...l, cover: { ...l.cover, coverOnly: e.target.checked } }), "cover")}
            className="mt-0.5 h-4 w-4 accent-white"
          />
          <span>
            Use only as the cover
            <span className="block text-xs text-zinc-500">Hides this photo from the pages.</span>
          </span>
        </label>
      )}

      {coverImage && (
        <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={doc.look.cover.layout.fit === "fit"}
            onChange={(e) =>
              setLook((l) => ({ ...l, cover: { ...l.cover, layout: { ...l.cover.layout, fit: e.target.checked ? "fit" : "fill", zoom: 1, x: 0, y: 0 } } }), "cover")
            }
            className="h-4 w-4 accent-white"
          />
          Show the whole photo without cropping
        </label>
      )}

      <p className="mt-4 text-xs leading-relaxed text-zinc-500">
        Pan and zoom the cover on the canvas. Choose a different photo for the end of the album in the End cover tab.
      </p>
    </>
  );

  const backPanel = (
    <>
      <Heading>End cover photo</Heading>
      <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1">
        <Tile
          selected={!doc.look.backCover.imageId}
          label="Same as the opening cover"
          onClick={() => setLook((l) => ({ ...l, backCover: { ...l.backCover, imageId: null, coverOnly: false } }), "back")}
        >
          <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(coverUrl)})` }} />
          <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-[11px]">Same as front</span>
        </Tile>
        {thumbs.map((s) => (
          <Tile
            key={s.id}
            selected={doc.look.backCover.imageId === s.id}
            label={`Use ${s.fileName ?? "this photo"} as the end cover`}
            onClick={() => setLook((l) => ({ ...l, backCover: { ...l.backCover, imageId: s.id } }), "back")}
          >
            <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(s.thumbnail ?? s.url)})` }} />
          </Tile>
        ))}
      </div>

      {backImage && (
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={doc.look.backCover.coverOnly}
            onChange={(e) => setLook((l) => ({ ...l, backCover: { ...l.backCover, coverOnly: e.target.checked } }), "back")}
            className="h-4 w-4 accent-white"
          />
          Use only as the end cover (hidden from inside pages)
        </label>
      )}
      {backImage && (
        <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={doc.look.backCover.layout.fit === "fit"}
            onChange={(e) =>
              setLook((l) => ({ ...l, backCover: { ...l.backCover, layout: { ...l.backCover.layout, fit: e.target.checked ? "fit" : "fill", zoom: 1, x: 0, y: 0 } } }), "back")
            }
            className="h-4 w-4 accent-white"
          />
          Show the whole photo without cropping
        </label>
      )}

      <p className="mt-4 text-xs leading-relaxed text-zinc-500">
        This is the last page customers see. Pan and zoom it on the canvas.
      </p>
    </>
  );

  // The colour layout in use, or top to bottom when coming from Cinematic, Solid or a photo
  const blend = (mode: AlbumLook["background"]["mode"]) =>
    mode === "center" || mode === "corner" || mode === "sides" ? mode : "gradient";

  const backgroundPanel = (
    <>
      <Heading>Colour grade</Heading>
      <div className="grid grid-cols-4 gap-2">
        {BACKGROUND_PRESETS.map((p) => {
          const glow = p.value.mode === "glow";
          const isOn = glow
            ? backdrop.mode === "glow"
            : backdrop.mode !== "glow" && backdrop.mode !== "image" && backdrop.color === p.value.color && backdrop.color2 === p.value.color2;
          return (
            <motion.button
              key={p.id}
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.95 }}
              aria-pressed={isOn}
              onClick={() =>
                setLook((l) => ({ ...l, background: { ...l.background, ...p.value, mode: glow ? "glow" : blend(l.background.mode) } }), "bg")
              }
              className="grid gap-1 text-center text-[11px] text-zinc-400"
            >
              <span
                aria-hidden
                className={`block aspect-square w-full rounded-xl border border-white/10 ring-2 ${isOn ? "ring-white" : "ring-transparent"}`}
                style={
                  glow
                    ? { background: "conic-gradient(from 200deg, #3b2a1a, #1b2a3a, #3a1b2c, #3b2a1a)" }
                    : backdropBase({ ...p.value, blur: 0 })
                }
              />
              <span className="truncate">{p.label}</span>
            </motion.button>
          );
        })}
      </div>

      <Heading>Blend</Heading>
      <div className="grid grid-cols-3 gap-2">
        {BACKGROUND_STYLES.map((option) => (
          <button
            key={option.mode}
            type="button"
            aria-pressed={backdrop.mode === option.mode}
            onClick={() => setLook((l) => ({ ...l, background: { ...l.background, mode: option.mode } }), "bg")}
            className="grid gap-1 text-center text-[11px] text-zinc-400"
          >
            <span
              aria-hidden
              className={`block aspect-[4/3] w-full rounded-xl border border-white/10 ring-2 ${backdrop.mode === option.mode ? "ring-white" : "ring-transparent"}`}
              style={backdropBase({ ...backdrop, mode: option.mode })}
            />
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      <Heading>Custom colours</Heading>
      <div className="flex items-center gap-3">
        {(["color", "color2"] as const).map((key, i) => (
          <label key={key} className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="color"
              aria-label={i === 0 ? "Backdrop colour" : "Second backdrop colour"}
              value={backdrop[key]}
              onChange={(e) =>
                setLook((l) => {
                  const bg = { ...l.background, [key]: e.target.value };
                  return { ...l, background: { ...bg, mode: bg.color === bg.color2 ? "color" : blend(bg.mode) } };
                }, "bg")
              }
              className="h-10 w-12 cursor-pointer rounded-xl border border-white/10 bg-transparent p-1"
            />
            {i === 0 ? "Base" : "Accent"}
          </label>
        ))}
      </div>

      <Heading>Photo backdrop</Heading>
      <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto pr-1">
        {thumbs.map((s) => (
          <Tile
            key={s.id}
            selected={backdrop.mode === "image" && backdrop.imageId === s.id}
            label={`Use ${s.fileName ?? "this photo"} as the backdrop`}
            onClick={() => setLook((l) => ({ ...l, background: { ...l.background, mode: "image", imageId: s.id } }), "bg")}
          >
            <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(s.thumbnail ?? s.url)})` }} />
          </Tile>
        ))}
      </div>
      {backdrop.mode === "image" && (
        <label className="mt-3 block text-sm text-zinc-300">
          Blur
          <input
            type="range"
            min={0}
            max={80}
            value={backdrop.blur}
            onChange={(e) => setLook((l) => ({ ...l, background: { ...l.background, blur: Number(e.target.value) } }), "blur")}
            className="mt-1 h-8 w-full accent-white"
          />
        </label>
      )}
      <p className="mt-4 text-xs leading-relaxed text-zinc-500">
        This is what customers see behind the book. Cinematic follows the colours of the page being read.
      </p>
    </>
  );

  // Custom size: type the whole spread in inches (a 9 x 12 in page is 18 x 12)
  // Keep the custom boxes in step with the real size (preset, undo, redo)
  useEffect(() => {
    const [w, h] = doc.size.split("x");
    setCustomW(w ?? "");
    setCustomH(h ?? "");
  }, [doc.size]);

  const customValid = isValidSheetSize(`${customW}x${customH}`);
  const customChanged = `${customW}x${customH}` !== doc.size;
  // Auto size: an opt-in that shapes the sheet like the first uploaded spread
  const insidePhotos = ordered
    .filter((s) => s.url && s.id !== doc.look.cover.imageId && s.id !== doc.look.backCover.imageId)
    .slice(0, 3);
  const insideKey = JSON.stringify(insidePhotos.map((s) => s.url));
  const firstId = insidePhotos[0]?.id;
  const [autoSize, setAutoSize] = useState(false);
  const [photo, setPhoto] = useState<{ id: string; size: string } | null>(null);

  useEffect(() => {
    try {
      setAutoSize(localStorage.getItem("album-auto-size") === "1");
    } catch {}
  }, []);

  useEffect(() => {
    if (!firstId) return;
    let live = true;
    const load = (url: string) =>
      new Promise<[number, number] | null>((done) => {
        const image = new window.Image();
        image.onload = () => done([image.naturalWidth, image.naturalHeight]);
        image.onerror = () => done(null);
        image.src = url;
      });
    Promise.all((JSON.parse(insideKey) as string[]).map(load)).then((found) => {
      // A single cover-shaped page is narrower than a spread, so take the widest
      const widest = found.flatMap((f) => (f ? [f] : [])).sort((a, b) => b[0] / b[1] - a[0] / a[1])[0];
      const size = widest && sheetSizeFromPhoto(widest[0], widest[1], sheetHeight);
      if (live && size) setPhoto({ id: firstId, size });
    });
    return () => {
      live = false;
    };
  }, [firstId, insideKey, sheetHeight]);

  // Applies once per first photo, so a size picked by hand afterwards stays
  useEffect(() => {
    if (!autoSize || !photo || photo.id !== firstId) return;
    try {
      const key = `album-auto-size:${photo.id}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {}
    if (photo.size !== doc.size) update((d) => ({ ...d, size: photo.size }), "size");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSize, photo, firstId]);

  const toggleAutoSize = (on: boolean) => {
    setAutoSize(on);
    try {
      localStorage.setItem("album-auto-size", on ? "1" : "0");
      if (on && firstId) localStorage.removeItem(`album-auto-size:${firstId}`);
    } catch {}
  };

  const sizeInput =
    "h-10 w-full rounded-xl border border-white/10 bg-[#0c0c0e] px-3 text-center text-sm text-white outline-none focus:border-white/40";

  const formatPanel = (
    <>
      <Heading>Sheet size</Heading>
      <div role="group" aria-label="Album format" className="grid gap-2">
        {formats.map((format) => (
          <button
            key={format.size}
            type="button"
            aria-pressed={format.size === doc.size}
            onClick={() => update((d) => ({ ...d, size: format.size }), "size")}
            className={`${tool} justify-between ${format.size === doc.size ? active : ""}`}
          >
            <span>{format.label}</span>
            <span className="text-xs opacity-60">{format.size.split("x").reverse().join(" × ")} in</span>
          </button>
        ))}
      </div>

      <Heading>Match my photos</Heading>
      <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-200">
        <input type="checkbox" className="h-5 w-5 accent-white" checked={autoSize} onChange={(e) => toggleAutoSize(e.target.checked)} />
        Set size automatically from the inside spreads
      </label>
      {photo && photo.id === firstId && photo.size !== doc.size && (
        <button type="button" className={`${tool} mt-2 w-full`} onClick={() => update((d) => ({ ...d, size: photo.size }), "size")}>
          Use photo size: {photo.size.split("x").reverse().join(" × ")} in
        </button>
      )}

      <Heading>Custom size</Heading>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="grid gap-1 text-xs text-zinc-400">
          Height (in)
          <input
            value={customH}
            onChange={(e) => setCustomH(e.target.value.replace(/\D/g, "").slice(0, 2))}
            inputMode="numeric"
            aria-label="Spread height in inches"
            className={sizeInput}
          />
        </label>
        <span aria-hidden className="pb-2 text-zinc-400">×</span>
        <label className="grid gap-1 text-xs text-zinc-400">
          Width (in)
          <input
            value={customW}
            onChange={(e) => setCustomW(e.target.value.replace(/\D/g, "").slice(0, 2))}
            inputMode="numeric"
            aria-label="Spread width in inches"
            className={sizeInput}
          />
        </label>
      </div>
      <button
        type="button"
        className={`${tool} mt-2 w-full`}
        disabled={!customValid || !customChanged}
        onClick={() => update((d) => ({ ...d, size: `${customW}x${customH}` }), "size")}
      >
        Apply custom size
      </button>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        This is the whole open spread, {MIN_SHEET_IN} to {MAX_SHEET_IN} in. Enter height × width: two 9 in wide, 12 in tall pages make 12 × 18.
        Currently {doc.size.split("x").reverse().join(" × ")} in.
      </p>
      <p className="mt-4 text-xs leading-relaxed text-zinc-500">
        Changing the size re-frames every page. Check your crops afterwards.
      </p>
    </>
  );

  const panels: Record<Tool, React.ReactNode> = {
    photo: photoPanel,
    cover: coverPanel,
    back: backPanel,
    background: backgroundPanel,
    format: formatPanel,
  };

  const preview = mode === "preview";

  // The preview shows the draft as it is right now, unsaved changes included
  const viewerSpreads = shown.flatMap((s) => (s.url ? [{ url: s.url, ...layoutOf(s) }] : []));
  const draftLook = viewerLookFromDraft(
    doc.look,
    (id) => spreads.find((s) => s.id === id)?.url ?? null,
    patternUrl,
  );

  const pill =
    "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium text-zinc-300 transition hover:bg-white/10";
  const pillOn = "!bg-white !text-black";

  const hasPages = Boolean(current);
  const showGrid = hasPages && !preview;
  const coverThumb = coverImage?.thumbnail ?? coverImage?.url ?? patternUrl;
  const backThumb = backImage?.thumbnail ?? backImage?.url ?? coverThumb;
  const toolLabel = TOOLS.find((t) => t.id === activeTool)?.label ?? "Adjust";

  // Fonts are only needed to draw text saved before text editing was removed
  const hasText =
    ordered.some((s) => layoutOf(s).texts.length > 0) ||
    doc.look.cover.layout.texts.length > 0 ||
    doc.look.backCover.layout.texts.length > 0;

  // The spread grid: search, filter, and groups of SPREADS_PER_GROUP
  const attention = (s: EditorSpread) => s.status === "FAILED";
  const attentionCount = shown.filter(attention).length;
  const needle = query.trim().toLowerCase();
  const searching = needle !== "" || filter === "attention";
  const listed = shown
    .map((s, position) => ({ s, position }))
    .filter(
      ({ s, position }) =>
        (filter === "all" || attention(s)) &&
        (needle === "" ||
          (s.fileName ?? "").toLowerCase().includes(needle) ||
          String(position + 1) === needle),
    );
  const gridPages = Math.max(1, Math.ceil(listed.length / SPREADS_PER_GROUP));
  const groupNo = Math.min(gridPage, gridPages - 1);
  const visible = listed.slice(groupNo * SPREADS_PER_GROUP, (groupNo + 1) * SPREADS_PER_GROUP);
  const allListedPicked = listed.length > 0 && listed.every(({ s }) => selected.has(s.id));

  const pickCover = (which: "cover" | "back") => {
    setMode("edit");
    selectTool(which);
  };

  const goTo = (to: number) => {
    const position = clamp(to, 0, shown.length - 1);
    const target = shown[position];
    if (!target) return;
    setMode("edit");
    setPageId(target.id);
    setStage("pages");
    if (activeTool === "cover" || activeTool === "back") setActiveTool("photo");
    if (!searching) setGridPage(Math.floor(position / SPREADS_PER_GROUP));
  };

  const spreadTile = ({ s, position }: { s: EditorSpread; position: number }) => {
    const isCurrent = stage === "pages" && current?.id === s.id;
    const isPicked = selected.has(s.id);

    return (
      <li
        key={s.id}
        draggable={!searching && !selecting}
        onDragStart={() => {
          if (!searching && !selecting) setDragFrom(position);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={() => {
          if (dragFrom !== null && !searching) move(dragFrom, position);
          setDragFrom(null);
        }}
        onDragEnd={() => setDragFrom(null)}
        className={dragFrom === position ? "opacity-40" : ""}
      >
        <button
          type="button"
          onClick={() => (selecting ? toggleSelected(s.id) : goTo(position))}
          aria-current={selecting ? undefined : isCurrent}
          aria-pressed={selecting ? isPicked : undefined}
          aria-label={`Edit pages ${position * 2 + 1} and ${position * 2 + 2}${s.fileName ? `, ${s.fileName}` : ""}`}
          className={`block w-full overflow-hidden rounded-lg ring-2 transition ${(selecting ? isPicked : isCurrent) ? "ring-white" : "ring-transparent hover:ring-white/30"}`}
        >
          <span className="relative block overflow-hidden bg-zinc-800" style={{ aspectRatio: spreadRatio, containerType: "size" }}>
            {s.thumbnail ? (
              <>
                <span className="absolute inset-0 block" style={layerStyle(s.thumbnail, layoutOf(s))} />
                {layoutOf(s).texts.map((t) => (
                  <span key={t.id} aria-hidden style={{ ...textLayerStyle(t), pointerEvents: "none" }}>
                    {t.text}
                  </span>
                ))}
              </>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">
                {s.status === "FAILED" ? "Failed" : "Processing…"}
              </span>
            )}
            <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-[11px] font-semibold leading-4 text-white">
              {position + 1}
            </span>
            {selecting && (
              <span
                aria-hidden
                className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded border ${isPicked ? "border-white bg-white text-black" : "border-white/70 bg-black/50"}`}
              >
                {isPicked && <Check className="h-3.5 w-3.5" />}
              </span>
            )}
            {attention(s) && (
              <span className="absolute bottom-1 right-1 rounded bg-amber-500 px-1.5 text-[10px] font-semibold leading-4 text-black">
                Needs attention
              </span>
            )}
          </span>
        </button>
        <p className="mt-1 truncate text-[11px] text-zinc-400">
          Pages {position * 2 + 1}–{position * 2 + 2}
        </p>
      </li>
    );
  };

  const spreadsCard = (
    <div className={ui.card}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-base font-semibold">
          Spreads <span className="text-sm font-normal text-zinc-400">{shown.length} · {shown.length * 2} pages</span>
        </h3>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          Go to
          <input
            key={index}
            defaultValue={index + 1}
            inputMode="numeric"
            aria-label="Go to spread number"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                const n = Number(event.currentTarget.value);
                if (Number.isFinite(n)) goTo(Math.round(n) - 1);
              }
            }}
            onBlur={(event) => {
              const n = Number(event.currentTarget.value);
              if (Number.isFinite(n) && Math.round(n) - 1 !== index) goTo(Math.round(n) - 1);
            }}
            className="h-10 w-16 rounded-xl border border-white/10 bg-[#0c0c0e] text-center text-sm text-white outline-none focus:border-white/40"
          />
        </label>
        <div className="relative order-last w-full @xl:order-none @xl:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setGridPage(0);
            }}
            placeholder="Search file name"
            aria-label="Search spreads by file name or number"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0c0c0e] pl-9 pr-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40"
          />
        </div>
        {(attentionCount > 0 || filter === "attention") && (
          <>
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => {
            setFilter("all");
            setGridPage(0);
          }}
          className={`${tool} ${filter === "all" ? active : ""}`}
        >
          All {shown.length}
        </button>
        <button
          type="button"
          aria-pressed={filter === "attention"}
          onClick={() => {
            setFilter("attention");
            setGridPage(0);
          }}
          className={`${tool} ${filter === "attention" ? active : ""}`}
        >
          Needs attention {attentionCount}
        </button>
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!selecting ? (
          <button type="button" className={tool} onClick={() => setSelecting(true)} disabled={shown.length === 0}>
            <ListChecks className="h-4 w-4" aria-hidden />
            Select
          </button>
        ) : (
          <>
            <button
              type="button"
              className={tool}
              onClick={() =>
                setSelected(
                  allListedPicked ? new Set() : new Set(listed.map(({ s }) => s.id)),
                )
              }
              disabled={listed.length === 0}
            >
              {allListedPicked ? "Clear selection" : `Select all (${listed.length})`}
            </button>
            <button
              type="button"
              className={`${tool} !border-red-500/40 !text-red-300`}
              onClick={() => askDelete(selectedIds)}
              disabled={selectedIds.length === 0 || deleting}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </button>
            <button type="button" className={tool} onClick={stopSelecting}>
              <X className="h-4 w-4" aria-hidden />
              Cancel
            </button>
            <span className="text-sm text-zinc-400" aria-live="polite">
              {selectedIds.length} selected
            </span>
          </>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(
          [
            ["cover", "Opening cover", coverThumb],
            ["back", "End cover", backThumb],
          ] as const
        ).map(([id, label, thumb]) => (
          <button
            key={id}
            type="button"
            onClick={() => pickCover(id)}
            aria-current={stage === id}
            className={`flex items-center gap-3 rounded-xl border p-2 text-left text-sm transition ${stage === id ? "border-white" : "border-white/10 hover:border-white/30"}`}
          >
            <span className="h-9 w-20 shrink-0 rounded-md bg-zinc-800 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(thumb)})` }} />
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-400">No spreads match.</p>
      ) : (
        <ol aria-label="Spreads" className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-2.5 gap-y-3">
          {visible.map(spreadTile)}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-300">
        <span aria-live="polite">
          {listed.length === 0
            ? "0 spreads"
            : `Showing ${groupNo * SPREADS_PER_GROUP + 1}–${Math.min(listed.length, (groupNo + 1) * SPREADS_PER_GROUP)} of ${listed.length}`}
        </span>
        {gridPages > 1 && (
          <nav aria-label="Spread groups" className="flex items-center gap-1.5">
            <button type="button" className={`${tool} !h-9 !min-w-9 !px-2`} disabled={groupNo === 0} onClick={() => setGridPage(groupNo - 1)} aria-label="Previous group">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            {pagerList(groupNo, gridPages).map((n, i) =>
              n === "gap" ? (
                <span key={`gap${i}`} aria-hidden className="px-1 text-zinc-400">
                  …
                </span>
              ) : (
                <button
                  key={n}
                  type="button"
                  aria-current={n === groupNo ? "page" : undefined}
                  className={`${tool} !h-9 !min-w-9 !px-2 ${n === groupNo ? active : ""}`}
                  onClick={() => setGridPage(n)}
                >
                  {n + 1}
                </button>
              ),
            )}
            <button type="button" className={`${tool} !h-9 !min-w-9 !px-2`} disabled={groupNo >= gridPages - 1} onClick={() => setGridPage(groupNo + 1)} aria-label="Next group">
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </nav>
        )}
      </div>
      <p className="mt-2 text-xs text-zinc-400">
        {searching
          ? "Clear the search or filter to drag spreads into a new order."
          : "Drag a spread to change its order. The arrows under the canvas move it further."}
      </p>
    </div>
  );

  const canvasArea = !current ? (
    <p className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-zinc-400">
      No pages yet. Upload your spread images below. Each image is one open spread
      of the album, so a {sheetHeight} × {sheetWidth} in design fits exactly.
    </p>
  ) : preview ? (
    <AlbumViewer
      spreads={viewerSpreads}
      coverUrl={draftLook.coverUrl}
      coverLayout={draftLook.coverLayout}
      sheetWidth={sheetWidth}
      sheetHeight={sheetHeight}
      musicUrl={musicUrl}
      title={albumTitle}
      studioName={studioName}
      background={draftLook.background}
      backCoverUrl={draftLook.backCoverUrl}
      backCoverLayout={draftLook.backCoverLayout}
      intro={false}
    />
  ) : (
    <div>
      <div
        className="relative isolate overflow-hidden rounded-2xl border border-white/10 p-2 sm:p-4"
        style={backdrop.mode === "glow" ? { background: "radial-gradient(ellipse at center,#27272a 0%,#09090b 80%)" } : backdropBase(backdrop)}
      >
        {backdropImage && (
          <span
            aria-hidden
            className="absolute -z-10 bg-cover bg-center"
            style={{ inset: -backdrop.blur * 2, backgroundImage: `url(${JSON.stringify(backdropImage)})`, filter: `blur(${backdrop.blur}px)` }}
          />
        )}
        <div className="mx-auto w-full" style={{ maxWidth: `max(280px, calc((100dvh - 12rem) * ${ratio}))` }}>
          <Canvas url={canvasUrl} layout={layout} ratio={ratio} fold={!onCover} onChange={change} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-300">
          {onBack ? "End cover" : onCover ? "Opening cover" : `Left page ${index * 2 + 1} · Right page ${index * 2 + 2}`}
        </p>
        {!onCover && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={tool} disabled={index === 0} onClick={() => goTo(index - 1)} aria-label="Previous spread">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-24 text-center text-sm text-zinc-300" aria-live="polite">
              Spread {index + 1} of {shown.length}
            </p>
            <button type="button" className={tool} disabled={index === shown.length - 1} onClick={() => goTo(index + 1)} aria-label="Next spread">
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" className={tool} disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={`Move spread ${index + 1} earlier`} title="Move earlier">
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" className={tool} disabled={index === shown.length - 1} onClick={() => move(index, index + 1)} aria-label={`Move spread ${index + 1} later`} title="Move later">
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" className={`${tool} !text-red-300`} disabled={deleting} onClick={() => askDelete([current.id])} aria-label={`Delete spread ${index + 1}`}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section aria-labelledby="editor-heading" onKeyDown={onKeyDown} className="@container">
      {hasText && <link rel="stylesheet" href={FONTS_HREF} precedence="default" />}
      <h2 id="editor-heading" className="sr-only">
        Album studio
      </h2>

      <div className="z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#111113] p-2 lg:sticky lg:top-0">
        {!hasPages ? (
          <span />
        ) : preview ? (
          <p className={`${ui.muted} px-2`}>Preview shows your draft, including changes you have not saved.</p>
        ) : (
          <nav aria-label="Editor tools" className="flex max-w-full gap-1 overflow-x-auto">
            {TOOLS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={activeTool === id}
                onClick={() => selectTool(id)}
                className={`${pill} ${activeTool === id ? pillOn : ""}`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Editor or preview" className="flex gap-1 rounded-xl border border-white/10 bg-[#18181b]/80 p-1">
            {([
              { id: "edit", label: "Edit", Icon: Pencil },
              { id: "preview", label: "Preview", Icon: Eye },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                title={label}
                onClick={() => setMode(id)}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm transition ${mode === id ? "bg-white font-medium text-black" : "text-zinc-300 hover:bg-white/10"}`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span className="sr-only @5xl:not-sr-only">{label}</span>
              </button>
            ))}
          </div>
          <button type="button" className={tool} onClick={undo} disabled={past.current.length === 0} aria-label="Undo" title="Undo (Ctrl + Z)">
            <Undo2 className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className={tool} onClick={redo} disabled={future.current.length === 0} aria-label="Redo" title="Redo (Ctrl + Shift + Z)">
            <Redo2 className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" onClick={save} disabled={!dirty || saving} title="Save (Ctrl + S)" className={`${ui.primary} !min-h-10 !rounded-xl`}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            {dirty ? "Save changes" : "Saved"}
          </button>
        </div>
      </div>

      {message && (
        <p role={message.error ? "alert" : "status"} className={`mt-3 text-sm ${message.error ? "text-red-400" : "text-emerald-300"}`}>
          {message.text}
        </p>
      )}

      {/* Tools match the canvas height and scroll inside; everything below is full width. */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className={`min-w-0 ${showGrid ? "" : "@4xl:col-span-2"}`}>{canvasArea}</div>

        {showGrid && (
          <div className="relative min-w-0 @4xl:min-h-[24rem]">
            <div className={`${ui.card} @4xl:absolute @4xl:inset-0 @4xl:overflow-y-auto`}>
              <h3 className="mb-3 text-base font-semibold">{toolLabel}</h3>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTool}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                >
                  {panels[activeTool]}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}

        {showGrid && <div className="min-w-0 @4xl:col-span-2">{spreadsCard}</div>}

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 @4xl:col-span-2">
          {aside}
        </div>
      </div>

      <ConfirmDialog
        open={confirmIds !== null}
        title={
          confirmIds && confirmIds.length > 1
            ? `Delete ${confirmIds.length} photos?`
            : "Delete this photo?"
        }
        message={
          <>
            <p>
              {confirmIds && confirmIds.length > 1
                ? `${confirmIds.length} photos will be removed from this album and deleted from storage.`
                : `${spreads.find((s) => s.id === confirmIds?.[0])?.fileName ?? "This photo"} will be removed from this album and deleted from storage.`}{" "}
              This cannot be undone.
            </p>
            {confirmIds?.some(
              (id) =>
                id === doc.look.cover.imageId ||
                id === doc.look.backCover.imageId ||
                (doc.look.background.mode === "image" && id === doc.look.background.imageId),
            ) && (
              <p className="text-amber-300">
                One of them is used as the cover or backdrop. Pick another photo for it afterwards.
              </p>
            )}
          </>
        }
        confirmLabel={confirmIds && confirmIds.length > 1 ? `Delete ${confirmIds.length} photos` : "Delete photo"}
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) setConfirmIds(null);
        }}
      />
    </section>
  );
}
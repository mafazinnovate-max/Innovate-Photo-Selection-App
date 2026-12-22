// Design tokens shared by every e-album screen. They copy the event page:
// near-black canvas, one big rounded panel, softer cards inside it, white
// primary buttons and dark outlined secondary buttons.
export const ui = {
  page: "min-h-screen bg-[#09090b] text-white",
  panel: "rounded-3xl border border-white/10 bg-[#111113]/95 p-4 shadow-[0_30px_80px_rgba(0,0,0,0.5)] sm:p-7",
  card: "rounded-2xl border border-white/10 bg-[#18181b]/80 p-4 sm:p-5",
  heading: "text-lg font-semibold tracking-tight",
  muted: "text-sm text-zinc-400",
  primary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-semibold text-black transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-40 disabled:hover:bg-white",
  secondary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#1c1c20] px-4 text-sm text-zinc-100 transition hover:bg-[#26262b] active:scale-[0.98] disabled:opacity-40",
  danger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 text-sm text-red-300 transition hover:bg-red-500/20 disabled:opacity-40",
  input:
    "min-h-11 w-full rounded-2xl border border-white/10 bg-[#0c0c0e] px-4 text-base sm:text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-white/40",
  pill: "inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300",
  on: "!border-white !bg-white !text-black hover:!bg-white",
} as const;

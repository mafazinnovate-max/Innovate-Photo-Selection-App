"use client";

import { useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

// Shows the full customer link (this site's address + the album path)
export default function ShareLink({ path }: { path: string }) {
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);

  const url = `${origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the link stays selectable in the box
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        readOnly
        value={url}
        aria-label="Customer link"
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-11 w-full min-w-0 rounded-2xl border border-white/10 bg-[#0c0c0e] px-4 text-sm text-white outline-none focus:border-white/40"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={copy}
          className="min-h-11 flex-1 rounded-2xl bg-white px-5 text-sm font-semibold text-black transition hover:bg-zinc-200 active:scale-[0.98]"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          href={path}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-2xl border border-white/10 bg-[#1c1c20] px-5 text-sm text-zinc-100 transition hover:bg-[#26262b]"
        >
          Open
        </a>
      </div>
    </div>
  );
}

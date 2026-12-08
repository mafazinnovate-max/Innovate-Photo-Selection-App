import type { ReactNode } from "react";

/* Shared building blocks for the staff portal bento design. */

export const display = "font-[family-name:var(--font-grotesk)]";

export const bento =
    "grid grid-cols-2 auto-rows-[minmax(120px,auto)] gap-2.5 min-[900px]:grid-cols-4 min-[900px]:auto-rows-[200px] min-[900px]:gap-3";

export const card =
    "glow-card relative flex flex-col overflow-hidden rounded-[20px] border border-[var(--sp-b)] bg-[var(--sp-s)] p-4 min-[900px]:p-5";

export const label = "text-[13px] text-[var(--sp-mu)]";

export const bigNum = `${display} mt-auto text-[28px] font-bold min-[900px]:text-[34px]`;

const btnBase =
    "h-[46px] rounded-[14px] px-6 text-sm font-semibold transition hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transition-none";

export const btnPrimary = `${btnBase} bg-[var(--sp-y)] text-[var(--sp-bg)] disabled:bg-[var(--sp-s2)] disabled:text-[var(--sp-mu)] disabled:opacity-100`;
export const btnGhost = `${btnBase} border border-[var(--sp-b)] text-[var(--sp-tx)]`;

export const field =
    "h-12 w-full rounded-xl border border-[var(--sp-b)] bg-[var(--sp-bg)] px-3.5 text-sm text-[var(--sp-tx)] outline-none [color-scheme:dark] placeholder:text-[var(--sp-mu)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] disabled:opacity-60";

export const tagBase =
    "whitespace-nowrap rounded-full px-[11px] py-1 text-xs font-medium";

export type Tone = "g" | "r" | "y" | "bl";

export const tone: Record<Tone, { text: string; dot: string; tag: string }> = {
    g: {
        text: "text-[var(--sp-g)]",
        dot: "bg-[var(--sp-g)]",
        tag: "bg-[rgba(95,211,160,.14)] text-[var(--sp-g)]",
    },
    r: {
        text: "text-[var(--sp-r)]",
        dot: "bg-[var(--sp-r)]",
        tag: "bg-[rgba(255,138,128,.14)] text-[var(--sp-r)]",
    },
    y: {
        text: "text-[var(--sp-y)]",
        dot: "bg-[var(--sp-y)]",
        tag: "bg-[rgba(255,201,60,.14)] text-[var(--sp-y)]",
    },
    bl: {
        text: "text-[var(--sp-bl)]",
        dot: "bg-[var(--sp-bl)]",
        tag: "bg-[rgba(125,180,255,.14)] text-[var(--sp-bl)]",
    },
};

export function StatCard({
    tone: t,
    value,
    children,
    className = "",
}: {
    tone: Tone;
    value: number | string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={`${card} ${className}`}>
            <span
                aria-hidden="true"
                className={`mb-auto h-2.5 w-2.5 rounded-full ${tone[t].dot}`}
            />
            <div className={`${bigNum} ${tone[t].text}`}>{value}</div>
            <div className={label}>{children}</div>
        </div>
    );
}
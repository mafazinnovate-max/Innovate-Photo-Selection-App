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
    dimZero = false,
}: {
    tone: Tone;
    value: number | string;
    children: ReactNode;
    className?: string;
    /** Softens a zero value so non-zero counts stand out. */
    dimZero?: boolean;
}) {
    const isZero = dimZero && Number(value) === 0;

    return (
        <div className={`${card} ${className}`}>
            <span
                aria-hidden="true"
                className={`mb-auto h-2.5 w-2.5 rounded-full ${tone[t].dot}`}
            />
            <div
                className={`${bigNum} ${tone[t].text} ${isZero ? "opacity-[0.55]" : ""}`}
            >
                {value}
            </div>
            <div className={label}>{children}</div>
        </div>
    );
}

/**
 * One card, two counts. The total is the headline; the slanted meter shows
 * only what was actually recorded (a zero side gets no segment).
 */
export function SplitStatCard({
    title,
    paid,
    unpaid,
    className = "",
}: {
    title: string;
    paid: number;
    unpaid: number;
    className?: string;
}) {
    const total = paid + unpaid;
    const sides = [
        { name: "Paid", value: paid, dot: tone.g.dot },
        { name: "Unpaid", value: unpaid, dot: tone.r.dot },
    ];

    return (
        <div
            role="group"
            aria-label={`${title}: ${paid} paid, ${unpaid} unpaid`}
            className={`${card} min-h-[164px] ${className}`}
        >
            <span className={label}>{title}</span>

            <div className="mt-auto flex items-baseline gap-2 pt-3">
                <span
                    className={`${display} text-[36px] font-bold leading-none tabular-nums min-[900px]:text-[46px] ${
                        total === 0 ? "text-[var(--sp-mu)]" : "text-[var(--sp-tx)]"
                    }`}
                >
                    {total}
                </span>
                <span className={label}>in total</span>
            </div>

            <div aria-hidden="true" className="mt-3 flex h-3 gap-1.5 px-1">
                {total === 0 ? (
                    <span className="flex-1 -skew-x-[30deg] rounded-[3px] border border-dashed border-[var(--sp-mu)] opacity-40" />
                ) : (
                    sides
                        .filter((side) => side.value > 0)
                        .map((side) => (
                            <span
                                key={side.name}
                                className={`-skew-x-[30deg] rounded-[3px] ${side.dot}`}
                                style={{ flex: `${side.value} 1 0%` }}
                            />
                        ))
                )}
            </div>

            <dl className="mt-3.5 flex flex-wrap justify-between gap-x-3 gap-y-1.5 border-t border-[var(--sp-b)] pt-3 text-xs min-[900px]:text-[13px]">
                {sides.map((side) => (
                    <div key={side.name} className="flex items-center gap-1.5">
                        <dt className="flex items-center gap-1.5 text-[var(--sp-mu)]">
                            <span aria-hidden="true" className={`h-[7px] w-[7px] rounded-full ${side.dot}`} />
                            {side.name}
                        </dt>
                        <dd
                            className={`font-semibold tabular-nums ${
                                side.value === 0 ? "text-[var(--sp-mu)]" : "text-[var(--sp-tx)]"
                            }`}
                        >
                            {side.value}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
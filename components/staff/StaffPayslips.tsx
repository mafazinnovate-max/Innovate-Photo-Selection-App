"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

import { monthLabel } from "@/lib/payslip/content";

import { btnGhost, btnPrimary, card, display, label, tagBase, tone } from "./ui";

type PayslipItem = {
    id: string;
    month: string; // YYYY-MM
    versionNo: number;
    publishedAt: string | null;
    netPayable: string;
    isLatest: boolean;
};

function formatAmount(value: string) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    const digits = Number.isInteger(amount) ? 0 : 2;

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(amount);
}

function formatDate(iso: string | null) {
    if (!iso) return "—";

    return new Date(iso).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
    });
}

const linkButton = "inline-flex items-center justify-center no-underline";

function Actions({ id, primary }: { id: string; primary?: boolean }) {
    const base = `/api/staff/payslips/${id}/pdf`;

    return (
        <div className="flex flex-wrap gap-2">
            <a
                href={`${base}?disposition=inline`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btnGhost} ${linkButton}`}
            >
                View
            </a>
            <a
                href={`${base}?disposition=attachment`}
                download
                className={`${primary ? btnPrimary : btnGhost} ${linkButton}`}
            >
                Download PDF
            </a>
        </div>
    );
}

export default function StaffPayslips() {
    const [items, setItems] = useState<PayslipItem[] | null>(null);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        try {
            const response = await fetch("/api/staff/payslips", { cache: "no-store" });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) throw new Error(data.error || "Unable to load payslips.");

            setItems((data.payslips as PayslipItem[]) ?? []);
            setFailed(false);
        } catch (error) {
            setFailed(true);
            toast.error(error instanceof Error ? error.message : "Unable to load payslips.");
        }
    }, []);

    useEffect(() => {
        void load();

        // Refresh whenever the employee opens this tab, so new payslips show up.
        function onHashChange() {
            if (window.location.hash === "#payslips") void load();
        }

        window.addEventListener("hashchange", onHashChange);

        return () => window.removeEventListener("hashchange", onHashChange);
    }, [load]);

    if (items === null && !failed) {
        return (
            <div className={card}>
                <p className={label}>Loading your payslips…</p>
            </div>
        );
    }

    if (failed && items === null) {
        return (
            <div className={card}>
                <p className="text-sm">We couldn&apos;t load your payslips.</p>
                <div className="mt-4">
                    <button type="button" onClick={() => void load()} className={btnGhost}>
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    const list = items ?? [];

    if (list.length === 0) {
        return (
            <div className={card}>
                <h2 className={`${display} text-lg font-semibold`}>No payslips yet</h2>
                <p className="mt-1 text-sm text-[var(--sp-mu)]">
                    Payslips appear here once your studio publishes them.
                </p>
            </div>
        );
    }

    // Group by month; rows arrive newest month and newest version first.
    const months: { month: string; versions: PayslipItem[] }[] = [];

    for (const item of list) {
        const last = months[months.length - 1];

        if (last && last.month === item.month) last.versions.push(item);
        else months.push({ month: item.month, versions: [item] });
    }

    return (
        <div className="grid gap-2.5 min-[900px]:grid-cols-2 min-[900px]:gap-3">
            {months.map(({ month, versions }) => {
                const [latest, ...earlier] = versions;

                return (
                    <div key={month} className={`${card} min-w-0`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className={`${display} text-lg font-semibold`}>
                                    {monthLabel(month)}
                                </h2>
                                <p className={`${label} mt-0.5`}>
                                    Published {formatDate(latest.publishedAt)}
                                    {latest.versionNo > 1 ? ` · Version ${latest.versionNo}` : ""}
                                </p>
                            </div>
                            <span className={`${tagBase} ${tone.g.tag}`}>Latest</span>
                        </div>

                        <div className="mt-4">
                            <div className={label}>Net payable</div>
                            <div
                                className={`${display} mt-1 break-words text-[28px] font-bold tabular-nums text-[var(--sp-y)]`}
                            >
                                {formatAmount(latest.netPayable)}
                            </div>
                        </div>

                        <div className="mt-5">
                            <Actions id={latest.id} primary />
                        </div>

                        {earlier.length > 0 && (
                            <details className="mt-5 border-t border-[var(--sp-b)] pt-4">
                                <summary className="cursor-pointer text-sm text-[var(--sp-mu)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)]">
                                    Earlier versions ({earlier.length})
                                </summary>

                                <ul className="mt-3 space-y-3">
                                    {earlier.map((version) => (
                                        <li
                                            key={version.id}
                                            className="flex flex-wrap items-center justify-between gap-3"
                                        >
                                            <div className="min-w-0 text-sm">
                                                <span className="font-medium">
                                                    Version {version.versionNo}
                                                </span>{" "}
                                                <span className="text-[var(--sp-mu)]">
                                                    · {formatAmount(version.netPayable)} ·{" "}
                                                    {formatDate(version.publishedAt)}
                                                </span>
                                                <span className={`${tagBase} ${tone.y.tag} ml-2`}>
                                                    Superseded
                                                </span>
                                            </div>
                                            <Actions id={version.id} />
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = {
    open: boolean;
    title: string;
    message: ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    loadingLabel?: string;
    tone?: "danger" | "success";
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
};

/**
 * Accessible, responsive replacement for window.confirm().
 * - Esc, the backdrop and Cancel close it (disabled while `loading`)
 * - Focus starts on Cancel (safe default), Tab is trapped inside, focus is restored on close
 * - Page scroll is locked while open
 */
export default function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    loadingLabel = "Please wait...",
    tone = "danger",
    loading = false,
    onConfirm,
    onCancel,
}: Props) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);

    // Latest values for the key handler without re-running the open effect.
    const loadingRef = useRef(loading);
    const onCancelRef = useRef(onCancel);
    loadingRef.current = loading;
    onCancelRef.current = onCancel;

    useEffect(() => {
        if (!open) return;

        const previouslyFocused = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";
        cancelRef.current?.focus();

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                event.preventDefault();

                if (!loadingRef.current) onCancelRef.current();

                return;
            }

            if (event.key !== "Tab") return;

            const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
                "button:not([disabled])",
            );

            if (!focusable || focusable.length === 0) {
                event.preventDefault();
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
            previouslyFocused?.focus();
        };
    }, [open]);

    if (!open) return null;

    const isDanger = tone === "danger";

    return createPortal(
        <div
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) {
                    onCancel();
                }
            }}
        >
            <div
                ref={dialogRef}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:p-6"
            >
                <div className="flex items-start gap-4">
                    <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-lg font-bold ${
                            isDanger
                                ? "bg-red-500/15 text-red-400"
                                : "bg-emerald-500/15 text-emerald-400"
                        }`}
                    >
                        {isDanger ? "!" : "?"}
                    </span>

                    <div className="min-w-0 flex-1">
                        <h2
                            id={titleId}
                            className="text-base font-semibold text-white sm:text-lg"
                        >
                            {title}
                        </h2>

                        <div className="mt-2 space-y-2 break-words text-sm text-zinc-400">
                            {message}
                        </div>
                    </div>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        ref={cancelRef}
                        type="button"
                        onClick={onCancel}
                        disabled={loading}
                        className="min-h-[44px] w-full rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                        {cancelLabel}
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`min-h-[44px] w-full rounded-xl px-5 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${
                            isDanger
                                ? "bg-red-500 text-white hover:bg-red-400"
                                : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        }`}
                    >
                        {loading ? loadingLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
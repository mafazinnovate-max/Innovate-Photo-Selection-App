"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";

export default function StaffLogout() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    async function handleLogout() {
        if (loading) return;

        setLoading(true);

        try {
            const response = await fetch("/api/logout", {
                method: "POST",
            });

            if (!response.ok) {
                throw new Error("Logout failed");
            }

            router.replace("/login");
            router.refresh();
        } catch {
            setLoading(false);
            toast.error("Unable to logout. Please try again.");
        }
    }

    return (
        <button
            type="button"
            onClick={handleLogout}
            disabled={loading}
            className="flex w-[72px] flex-none flex-col items-center gap-1.5 rounded-2xl py-2 text-[10px] font-medium text-[var(--sp-r)] transition hover:bg-[var(--sp-s)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none min-[900px]:py-3 min-[900px]:text-[11px]"
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[22px] w-[22px]"
            >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            {loading ? "Logging out…" : "Logout"}
        </button>
    );
}
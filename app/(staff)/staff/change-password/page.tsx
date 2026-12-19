"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function StaffChangePasswordPage() {
    const router = useRouter();

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/staff/change-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    newPassword,
                    confirmPassword,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.message || "Could not change password.");
                return;
            }

            router.replace("/staff/dashboard");
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    const inputClass =
        "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition focus:border-zinc-500";

    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10">
            <section className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8">
                <div className="mb-7">
                    <p className="mb-2 text-sm font-medium text-zinc-400">
                        Staff Account
                    </p>

                    <h1 className="text-2xl font-bold tracking-tight text-white">
                        Set Your Password
                    </h1>

                    <p className="mt-2 text-sm leading-6 text-zinc-400">
                        Create a permanent password to continue to your staff dashboard.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="newPassword"
                            className="mb-2 block text-sm font-medium text-zinc-300"
                        >
                            New Password
                        </label>

                        <div className="relative">
                            <input
                                id="newPassword"
                                type={showNewPassword ? "text" : "password"}
                                value={newPassword}
                                onChange={(event) => setNewPassword(event.target.value)}
                                className={`${inputClass} pr-20`}
                                placeholder="Enter new password"
                                autoComplete="new-password"
                                required
                            />

                            <button
                                type="button"
                                onClick={() => setShowNewPassword((value) => !value)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-zinc-400 hover:text-white"
                            >
                                {showNewPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        <p className="mt-2 text-xs text-zinc-500">
                            At least 8 characters, one uppercase letter and one special character.
                        </p>
                    </div>

                    <div>
                        <label
                            htmlFor="confirmPassword"
                            className="mb-2 block text-sm font-medium text-zinc-300"
                        >
                            Confirm Password
                        </label>

                        <div className="relative">
                            <input
                                id="confirmPassword"
                                type={showConfirmPassword ? "text" : "password"}
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                                className={`${inputClass} pr-20`}
                                placeholder="Re-enter new password"
                                autoComplete="new-password"
                                required
                            />

                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword((value) => !value)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-zinc-400 hover:text-white"
                            >
                                {showConfirmPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
                        >
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? "Saving Password..." : "Set Password"}
                    </button>
                </form>
            </section>
        </main>
    );
}
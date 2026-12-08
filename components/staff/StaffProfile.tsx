"use client";

import { useState } from "react";

import { btnPrimary, card, display, field, label } from "./ui";

type Props = {
    fullName: string;
    employeeId: string;
    studioName: string;
    joiningDate: string | null;
    salaryType: "MONTHLY" | "DAILY";
};

function EyeIcon({ off }: { off: boolean }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-5 w-5"
        >
            {off ? (
                <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a14.7 14.7 0 0 1-3 3.6M6.5 7.6A14.6 14.6 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8" />
                    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                </>
            ) : (
                <>
                    <path d="M2.5 12c1-2 4.5-6 9.5-6s8.5 4 9.5 6c-1 2-4.5 6-9.5 6s-8.5-4-9.5-6z" />
                    <circle cx="12" cy="12" r="3" />
                </>
            )}
        </svg>
    );
}

function PasswordField({
    id,
    text,
    value,
    onChange,
    placeholder,
    autoComplete,
    disabled,
}: {
    id: string;
    text: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    autoComplete: string;
    disabled: boolean;
}) {
    const [visible, setVisible] = useState(false);

    return (
        <div>
            <label htmlFor={id} className={`${label} mb-1.5 block`}>
                {text}
            </label>
            <div className="relative">
                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    disabled={disabled}
                    className={`${field} pr-12`}
                />
                <button
                    type="button"
                    onClick={() => setVisible((current) => !current)}
                    aria-label={visible ? `Hide ${text.toLowerCase()}` : `Show ${text.toLowerCase()}`}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--sp-mu)] hover:text-[var(--sp-tx)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)]"
                >
                    <EyeIcon off={visible} />
                </button>
            </div>
        </div>
    );
}

export default function StaffProfile({
    fullName,
    employeeId,
    studioName,
    joiningDate,
    salaryType,
}: Props) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

    const details: { name: string; value: string }[] = [
        { name: "Full name", value: fullName },
        { name: "Employee ID", value: employeeId },
        { name: "Studio", value: studioName || "—" },
        { name: "Joining date", value: joiningDate ?? "—" },
        {
            name: "Salary type",
            value: salaryType === "MONTHLY" ? "Monthly" : "Daily",
        },
    ];

    function clearMessages() {
        setError("");
        setSuccess("");
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy) return;

        clearMessages();

        if (!currentPassword || !newPassword || !confirmPassword) {
            setError("Please fill in all password fields.");
            return;
        }

        if (newPassword.length < 8) {
            setError("New password must be at least 8 characters.");
            return;
        }

        if (!/[A-Z]/.test(newPassword)) {
            setError("New password must contain at least one uppercase letter.");
            return;
        }

        if (!/[^A-Za-z0-9]/.test(newPassword)) {
            setError("New password must contain at least one special character.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("New password and confirmation do not match.");
            return;
        }

        if (newPassword === currentPassword) {
            setError("New password must be different from the current one.");
            return;
        }

        setBusy(true);

        try {
            const response = await fetch("/api/staff/profile/password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    currentPassword,
                    newPassword,
                    confirmPassword,
                }),
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || data.message || "Unable to change password.",
                );
            }

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setSuccess("Password changed successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to change password.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
            {/* Details */}
            <div className={`${card} col-span-2 self-start`}>
                <div className="flex items-center gap-4">
                    <div
                        aria-hidden="true"
                        className={`${display} flex h-16 w-16 flex-none items-center justify-center rounded-full bg-[var(--sp-s2)] text-2xl font-bold text-[var(--sp-y)]`}
                    >
                        {initials}
                    </div>

                    <div className="min-w-0">
                        <h2 className={`${display} truncate text-xl font-semibold`}>
                            {fullName}
                        </h2>
                        <p className={`${label} mt-0.5`}>{employeeId}</p>
                    </div>
                </div>

                <dl className="mt-5">
                    {details.map((item) => (
                        <div
                            key={item.name}
                            className="flex items-center justify-between gap-4 border-b border-[var(--sp-b)] py-3.5 last:border-0"
                        >
                            <dt className="text-sm text-[var(--sp-mu)]">
                                {item.name}
                            </dt>
                            <dd className="text-right text-sm font-medium">
                                {item.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>

            {/* Reset password */}
            <div className={`${card} col-span-2 self-start`}>
                <h2 className={`${display} text-lg font-semibold`}>
                    Reset password
                </h2>
                <p className="mt-1 text-sm text-[var(--sp-mu)]">
                    Change the password you use to sign in.
                </p>

                <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
                    <PasswordField
                        id="currentPassword"
                        text="Current password"
                        value={currentPassword}
                        onChange={(value) => {
                            setCurrentPassword(value);
                            clearMessages();
                        }}
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        disabled={busy}
                    />

                    <PasswordField
                        id="newPassword"
                        text="New password"
                        value={newPassword}
                        onChange={(value) => {
                            setNewPassword(value);
                            clearMessages();
                        }}
                        placeholder="Minimum 8 characters"
                        autoComplete="new-password"
                        disabled={busy}
                    />

                    <PasswordField
                        id="confirmPassword"
                        text="Confirm new password"
                        value={confirmPassword}
                        onChange={(value) => {
                            setConfirmPassword(value);
                            clearMessages();
                        }}
                        placeholder="Re-enter new password"
                        autoComplete="new-password"
                        disabled={busy}
                    />

                    <p className="text-xs text-[var(--sp-mu)]">
                        At least 8 characters, 1 uppercase letter and 1 special
                        character.
                    </p>

                    <button
                        type="submit"
                        disabled={busy}
                        className={`${btnPrimary} !h-12`}
                    >
                        {busy ? "Changing…" : "Change password"}
                    </button>

                    <div className="min-h-[18px] text-[13px]" aria-live="polite">
                        {success && (
                            <p role="status" className="text-[var(--sp-g)]">
                                {success}
                            </p>
                        )}
                        {error && (
                            <p role="alert" className="text-[var(--sp-r)]">
                                {error}
                            </p>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
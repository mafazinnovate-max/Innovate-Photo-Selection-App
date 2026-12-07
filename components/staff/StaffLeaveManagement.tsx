
"use client";

import { useEffect, useState } from "react";

type LeaveRequest = {
    id: string;
    leaveType: string;
    duration: "FULL_DAY" | "HALF_DAY";
    startDate: string;
    endDate: string;
    reason: string | null;
    status: "PENDING" | "APPROVED" | "REJECTED";
    adminNote?: string | null;
    approvedAt?: string | null;
    createdAt: string;
};

const LEAVE_TYPES = [
    { value: "CL", label: "Casual Leave (CL)" },
    { value: "SL", label: "Sick Leave (SL)" },
    { value: "EL", label: "Earned Leave (EL)" },
    { value: "LWP", label: "Unpaid Leave (LWP)" },
];

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(new Date(value));
}

function getLeaveLabel(value: string) {
    return LEAVE_TYPES.find((item) => item.value === value)?.label ?? value;
}

function getStatusStyle(status: LeaveRequest["status"]) {
    switch (status) {
        case "APPROVED":
            return "bg-green-500/10 text-green-400 border-green-500/20";
        case "REJECTED":
            return "bg-red-500/10 text-red-400 border-red-500/20";
        default:
            return "bg-amber-500/10 text-amber-400 border-amber-500/20";
    }
}

export default function StaffLeaveManagement() {
    const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
    const [leaveType, setLeaveType] = useState("CL");
    const [duration, setDuration] = useState<"FULL_DAY" | "HALF_DAY">("FULL_DAY");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    async function loadLeaveRequests() {
        setLoading(true);
        setError("");

        try {
            const response = await fetch("/api/staff/leave-requests", {
                method: "GET",
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load leave history.");
            }

            setLeaveRequests(data.leaveRequests ?? []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load leave history.",
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadLeaveRequests();
    }, []);

    function handleDurationChange(value: "FULL_DAY" | "HALF_DAY") {
        setDuration(value);

        if (value === "HALF_DAY" && startDate) {
            setEndDate(startDate);
        }
    }

    function handleStartDateChange(value: string) {
        setStartDate(value);

        if (duration === "HALF_DAY") {
            setEndDate(value);
        } else if (endDate && endDate < value) {
            setEndDate(value);
        }
    }

    async function submitLeaveRequest(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy) return;

        setBusy(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch("/api/staff/leave-requests", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    leaveType,
                    duration,
                    startDate,
                    endDate: duration === "HALF_DAY" ? startDate : endDate,
                    reason,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to submit leave request.");
            }

            setSuccess("Leave request submitted successfully.");
            setStartDate("");
            setEndDate("");
            setReason("");
            setDuration("FULL_DAY");

            await loadLeaveRequests();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to submit leave request.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div>
                <h2 className="text-lg font-medium">Leave Management</h2>
                <p className="mt-1 text-sm text-slate-400">
                    Apply for leave and track your request status.
                </p>
            </div>

            <form onSubmit={submitLeaveRequest} className="mt-6 space-y-5">
                <div>
                    <label
                        htmlFor="leaveType"
                        className="mb-2 block text-sm text-slate-300"
                    >
                        Leave Type
                    </label>

                    <select
                        id="leaveType"
                        value={leaveType}
                        onChange={(event) => setLeaveType(event.target.value)}
                        disabled={busy}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-slate-500"
                    >
                        {LEAVE_TYPES.map((item) => (
                            <option key={item.value} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-2 block text-sm text-slate-300">
                        Leave Duration
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => handleDurationChange("FULL_DAY")}
                            disabled={busy}
                            aria-pressed={duration === "FULL_DAY"}
                            className={`rounded-lg border px-4 py-3 text-sm font-medium transition ${
                                duration === "FULL_DAY"
                                    ? "border-white bg-white text-slate-950"
                                    : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500"
                            }`}
                        >
                            Full Day
                        </button>

                        <button
                            type="button"
                            onClick={() => handleDurationChange("HALF_DAY")}
                            disabled={busy}
                            aria-pressed={duration === "HALF_DAY"}
                            className={`rounded-lg border px-4 py-3 text-sm font-medium transition ${
                                duration === "HALF_DAY"
                                    ? "border-white bg-white text-slate-950"
                                    : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500"
                            }`}
                        >
                            Half Day
                        </button>
                    </div>
                </div>

                <div className={`grid gap-5 ${duration === "FULL_DAY" ? "sm:grid-cols-2" : ""}`}>
                    <div>
                        <label
                            htmlFor="startDate"
                            className="mb-2 block text-sm text-slate-300"
                        >
                            {duration === "HALF_DAY" ? "Leave Date" : "Start Date"}
                        </label>

                        <input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(event) => handleStartDateChange(event.target.value)}
                            min={new Date().toLocaleDateString("en-CA", {
                                timeZone: "Asia/Kolkata",
                            })}
                            required
                            disabled={busy}
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-slate-500"
                        />
                    </div>

                    {duration === "FULL_DAY" && (
                        <div>
                            <label
                                htmlFor="endDate"
                                className="mb-2 block text-sm text-slate-300"
                            >
                                End Date
                            </label>

                            <input
                                id="endDate"
                                type="date"
                                value={endDate}
                                onChange={(event) => setEndDate(event.target.value)}
                                min={startDate || new Date().toLocaleDateString("en-CA", {
                                    timeZone: "Asia/Kolkata",
                                })}
                                required
                                disabled={busy}
                                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-slate-500"
                            />
                        </div>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="leaveReason"
                        className="mb-2 block text-sm text-slate-300"
                    >
                        Reason (Optional)
                    </label>

                    <textarea
                        id="leaveReason"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        maxLength={2000}
                        rows={3}
                        disabled={busy}
                        placeholder="Enter your reason for leave..."
                        className="w-full resize-y rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-slate-500"
                    />
                </div>

                <button
                    type="submit"
                    disabled={
                        busy ||
                        !startDate ||
                        (duration === "FULL_DAY" && !endDate) ||
                        (duration === "FULL_DAY" && endDate < startDate)
                    }
                    className="rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {busy ? "Submitting..." : "Submit Leave Request"}
                </button>
            </form>

            {success && (
                <p role="status" className="mt-4 text-sm text-green-400">
                    {success}
                </p>
            )}

            {error && (
                <p role="alert" className="mt-4 text-sm text-red-300">
                    {error}
                </p>
            )}

            <div className="mt-8 border-t border-slate-800 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-medium">Leave History</h3>

                    <button
                        type="button"
                        onClick={() => void loadLeaveRequests()}
                        disabled={loading || busy}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 disabled:opacity-50"
                    >
                        Refresh
                    </button>
                </div>

                {loading ? (
                    <p className="mt-5 text-sm text-slate-400">
                        Loading leave history...
                    </p>
                ) : leaveRequests.length === 0 ? (
                    <p className="mt-5 rounded-lg bg-slate-800/50 p-5 text-center text-sm text-slate-400">
                        No leave requests yet.
                    </p>
                ) : (
                    <div className="mt-5 space-y-3">
                        {leaveRequests.map((leave) => (
                            <div
                                key={leave.id}
                                className="rounded-lg border border-slate-800 bg-slate-800/40 p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="font-medium text-white">
                                            {getLeaveLabel(leave.leaveType)}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            {leave.duration === "HALF_DAY" ? "Half Day" : "Full Day"}
                                        </p>
                                    </div>

                                    <span
                                        className={`rounded-full border px-3 py-1 text-xs font-medium ${getStatusStyle(leave.status)}`}
                                    >
                                        {leave.status}
                                    </span>
                                </div>

                                <p className="mt-3 text-sm text-slate-300">
                                    {formatDate(leave.startDate)}
                                    {leave.duration === "FULL_DAY" && ` – ${formatDate(leave.endDate)}`}
                                </p>

                                {leave.reason && (
                                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-400">
                                        {leave.reason}
                                    </p>
                                )}

                                {leave.adminNote && (
                                    <div className="mt-3 rounded-lg bg-slate-900/70 p-3">
                                        <p className="text-xs font-medium text-slate-400">
                                            Admin Note
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">
                                            {leave.adminNote}
                                        </p>
                                    </div>
                                )}

                                <p className="mt-3 text-xs text-slate-500">
                                    Applied on {formatDate(leave.createdAt)}
                                </p>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

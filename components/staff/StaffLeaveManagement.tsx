"use client";

import { useEffect, useState } from "react";

import {
    StatCard,
    btnGhost,
    btnPrimary,
    card,
    display,
    field,
    label,
    tagBase,
    tone,
} from "./ui";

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

const LEAVES_PER_PAGE = 3;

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

function getStatusTag(status: LeaveRequest["status"]) {
    switch (status) {
        case "APPROVED":
            return tone.g.tag;
        case "REJECTED":
            return tone.r.tag;
        default:
            return tone.y.tag;
    }
}

function statusText(status: LeaveRequest["status"]) {
    return status.charAt(0) + status.slice(1).toLowerCase();
}

function todayIST() {
    return new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
    });
}

export default function StaffLeaveManagement() {
    const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
    const [leaveType, setLeaveType] = useState("CL");
    const [duration, setDuration] = useState<"FULL_DAY" | "HALF_DAY">(
        "FULL_DAY",
    );
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [page, setPage] = useState(1);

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

            setSuccess("Leave request submitted.");
            setPage(1);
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

    const approvedCount = leaveRequests.filter(
        (leave) => leave.status === "APPROVED",
    ).length;
    const pendingCount = leaveRequests.filter(
        (leave) => leave.status === "PENDING",
    ).length;
    const rejectedCount = leaveRequests.filter(
    (leave) => leave.status === "REJECTED",
).length;

    const totalPages = Math.max(
        1,
        Math.ceil(leaveRequests.length / LEAVES_PER_PAGE),
    );
    const currentPage = Math.min(page, totalPages);
    const pageStart = (currentPage - 1) * LEAVES_PER_PAGE;
    const pagedRequests = leaveRequests.slice(
        pageStart,
        pageStart + LEAVES_PER_PAGE,
    );

    const minDate = todayIST();

    return (
        <div className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
            {/* Apply form */}
            <div
                className={`${card} col-span-2 min-[900px]:col-start-1 min-[900px]:row-span-2 min-[900px]:row-start-1 min-[900px]:self-start`}
            >
                <h2 className={`${display} text-lg font-semibold`}>
                    Apply for leave
                </h2>

                <form
                    onSubmit={submitLeaveRequest}
                    className="mt-4 flex flex-1 flex-col gap-3.5"
                >
                    <div>
                        <label htmlFor="leaveType" className={`${label} mb-1.5 block`}>
                            Leave type
                        </label>
                        <select
                            id="leaveType"
                            value={leaveType}
                            onChange={(event) => setLeaveType(event.target.value)}
                            disabled={busy}
                            className={field}
                        >
                            {LEAVE_TYPES.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <span id="durationLabel" className={`${label} mb-1.5 block`}>
                            Duration
                        </span>
                        <div
                            role="group"
                            aria-labelledby="durationLabel"
                            className="flex rounded-[14px] border border-[var(--sp-b)] bg-[var(--sp-bg)] p-1"
                        >
                            {(
                                [
                                    ["FULL_DAY", "Full day"],
                                    ["HALF_DAY", "Half day"],
                                ] as const
                            ).map(([value, text]) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => handleDurationChange(value)}
                                    disabled={busy}
                                    aria-pressed={duration === value}
                                    className={`h-10 flex-1 rounded-[10px] text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] motion-reduce:transition-none ${
                                        duration === value
                                            ? "bg-[var(--sp-y)] text-[var(--sp-bg)]"
                                            : "text-[var(--sp-mu)]"
                                    }`}
                                >
                                    {text}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div
                        className={`grid gap-3 ${
                            duration === "FULL_DAY" ? "sm:grid-cols-2" : ""
                        }`}
                    >
                        <div>
                            <label htmlFor="startDate" className={`${label} mb-1.5 block`}>
                                {duration === "HALF_DAY" ? "Leave date" : "Start date"}
                            </label>
                            <input
                                id="startDate"
                                type="date"
                                value={startDate}
                                onChange={(event) =>
                                    handleStartDateChange(event.target.value)
                                }
                                min={minDate}
                                required
                                disabled={busy}
                                className={field}
                            />
                        </div>

                        {duration === "FULL_DAY" && (
                            <div>
                                <label htmlFor="endDate" className={`${label} mb-1.5 block`}>
                                    End date
                                </label>
                                <input
                                    id="endDate"
                                    type="date"
                                    value={endDate}
                                    onChange={(event) => setEndDate(event.target.value)}
                                    min={startDate || minDate}
                                    required
                                    disabled={busy}
                                    className={field}
                                />
                            </div>
                        )}
                    </div>

                    <div>
                        <label htmlFor="leaveReason" className={`${label} mb-1.5 block`}>
                            Reason (optional)
                        </label>
                        <textarea
                            id="leaveReason"
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            maxLength={2000}
                            rows={3}
                            disabled={busy}
                            placeholder="Add a short reason for your manager"
                            className={`${field} h-[84px] resize-none py-3`}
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
                        className={`${btnPrimary} !h-12`}
                    >
                        {busy ? "Submitting…" : "Submit leave request"}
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

            {/* History */}
            <div className={`${card} col-span-2 min-[900px]:col-start-3 min-[900px]:row-start-2`}>
                <div className="flex items-center justify-between gap-2">
                    <h2 className={`${display} text-lg font-semibold`}>
                        Leave history
                    </h2>

                    <div className="flex items-center gap-2">
                        <span className={`${tagBase} bg-[var(--sp-s2)] text-[var(--sp-mu)]`}>
                            {leaveRequests.length}{" "}
                            {leaveRequests.length === 1 ? "request" : "requests"}
                        </span>
                        <button
                            type="button"
                            onClick={() => void loadLeaveRequests()}
                            disabled={loading || busy}
                            className="rounded-full border border-[var(--sp-b)] px-3 py-1 text-xs font-medium text-[var(--sp-tx)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] disabled:opacity-50"
                        >
                            Refresh
                        </button>
                    </div>
                </div>

                <div className="mt-1 flex-1">
                    {loading ? (
                        <p className="mt-4 text-sm text-[var(--sp-mu)]">
                            Loading leave history…
                        </p>
                    ) : leaveRequests.length === 0 ? (
                        <p className="mt-4 text-sm text-[var(--sp-mu)]">
                            No leave requests yet. Use the form to apply.
                        </p>
                    ) : (
                        pagedRequests.map((leave) => (
                            <div
                                key={leave.id}
                                className="mt-3.5 rounded-2xl bg-[var(--sp-s2)] p-4"
                            >
                                <div className="flex items-center justify-between gap-2.5">
                                    <div>
                                        <b className="font-medium">
                                            {getLeaveLabel(leave.leaveType)}
                                        </b>
                                        <div className={`${label} mt-[3px]`}>
                                            {leave.duration === "HALF_DAY"
                                                ? "Half day"
                                                : "Full day"}{" "}
                                            · {formatDate(leave.startDate)}
                                            {leave.duration === "FULL_DAY" &&
                                                leave.endDate.slice(0, 10) !==
                                                    leave.startDate.slice(0, 10) &&
                                                ` – ${formatDate(leave.endDate)}`}
                                        </div>
                                    </div>

                                    <span className={`${tagBase} ${getStatusTag(leave.status)}`}>
                                        {statusText(leave.status)}
                                    </span>
                                </div>

                                {leave.reason && (
                                    <p className="mt-2.5 whitespace-pre-wrap text-sm text-[var(--sp-mu)]">
                                        {leave.reason}
                                    </p>
                                )}

                                {leave.adminNote && (
                                    <div className="mt-3 rounded-[10px] bg-[var(--sp-bg)] px-3 py-2.5 text-sm">
                                        <small className="mb-0.5 block text-[11px] text-[var(--sp-mu)]">
                                            Admin note
                                        </small>
                                        <span className="whitespace-pre-wrap">
                                            {leave.adminNote}
                                        </span>
                                    </div>
                                )}

                                <p className="mt-3 text-xs text-[var(--sp-mu)]">
                                    Applied on {formatDate(leave.createdAt)}
                                </p>
                            </div>
                        ))
                    )}
                </div>

                {totalPages > 1 && (
                    <nav
                        aria-label="Leave history pages"
                        className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--sp-b)] pt-3"
                    >
                        <button
                            type="button"
                            onClick={() => setPage(Math.max(1, currentPage - 1))}
                            disabled={currentPage === 1}
                            className={`${btnGhost} !h-10 !px-4`}
                        >
                            Previous
                        </button>

                        <span className="text-sm text-[var(--sp-mu)]">
                            Page {currentPage} of {totalPages}
                        </span>

                        <button
                            type="button"
                            onClick={() =>
                                setPage(Math.min(totalPages, currentPage + 1))
                            }
                            disabled={currentPage === totalPages}
                            className={`${btnGhost} !h-10 !px-4`}
                        >
                            Next
                        </button>
                    </nav>
                )}
            </div>

          <div className="col-span-2 order-first grid grid-cols-3 gap-2.5 min-[900px]:col-start-3 min-[900px]:row-start-1 min-[900px]:order-none min-[900px]:gap-3">
    <StatCard
        tone="g"
        value={approvedCount}
        className="min-h-[120px]"
    >
        Approved
    </StatCard>

    <StatCard
        tone="y"
        value={pendingCount}
        className="min-h-[120px]"
    >
        Pending
    </StatCard>

    <StatCard
        tone="r"
        value={rejectedCount}
        className="min-h-[120px]"
    >
        Rejected
    </StatCard>
</div>
        </div>
    );
}
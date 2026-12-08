
"use client";

import { useCallback, useEffect, useState } from "react";

type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";
type LeaveFilter = LeaveStatus | "ALL";

interface LeaveRequest {
    id: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    reason: string | null;
    status: LeaveStatus;
    adminNote: string | null;
    createdAt: string;
    staff: {
        id: string;
        employeeId: string;
        fullName: string;
        designation: string;
    };
}

const filters: { label: string; value: LeaveFilter }[] = [
    { label: "All", value: "ALL" },
    { label: "Pending", value: "PENDING" },
    { label: "Approved", value: "APPROVED" },
    { label: "Rejected", value: "REJECTED" },
];

function formatLeaveType(value: string) {
    const isHalfDay = value.endsWith("_HALF");
    const leaveType = isHalfDay
        ? value.slice(0, -5)
        : value;

    const labels: Record<string, string> = {
        CL: "Casual Leave",
        SL: "Sick Leave",
        EL: "Earned Leave",
        LWP: "Leave Without Pay",
    };

    return `${labels[leaveType] || leaveType} — ${
        isHalfDay ? "Half Day" : "Full Day"
    }`;
}

function formatDate(value: string) {
    const datePart = value.slice(0, 10);
    const [year, month, day] = datePart.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatDateTime(value: string) {
    return new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function AdminLeaveRequests() {
    const [filter, setFilter] = useState<LeaveFilter>("PENDING");
    const [requests, setRequests] = useState<LeaveRequest[]>([]);
    const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const query =
                filter === "ALL" ? "" : `?status=${filter}`;

            const response = await fetch(
                `/api/admin/leave-requests${query}`,
                { cache: "no-store" },
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Could not load leave requests.",
                );
            }

            setRequests(result.leaveRequests || []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not load leave requests.",
            );
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    async function processRequest(
        leaveRequestId: string,
        action: "APPROVE" | "REJECT",
    ) {
        if (processingId !== null) return;

        const actionLabel = action === "APPROVE" ? "approve" : "reject";

        if (!window.confirm(`Are you sure you want to ${actionLabel} this leave request?`)) {
            return;
        }

        setProcessingId(leaveRequestId);
        setError("");
        setMessage("");

        try {
            const response = await fetch("/api/admin/leave-requests", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    leaveRequestId,
                    action,
                    adminNote: adminNotes[leaveRequestId] || "",
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Could not update leave request.",
                );
            }

            setMessage(
                action === "APPROVE"
                    ? "Leave request approved successfully."
                    : "Leave request rejected successfully.",
            );

            setAdminNotes((current) => {
                const updated = { ...current };
                delete updated[leaveRequestId];
                return updated;
            });

            await fetchRequests();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not update leave request.",
            );
        } finally {
            setProcessingId(null);
        }
    }

    const statusStyles: Record<LeaveStatus, string> = {
        PENDING: "bg-amber-500/15 text-amber-400",
        APPROVED: "bg-emerald-500/15 text-emerald-400",
        REJECTED: "bg-red-500/15 text-red-400",
    };

    return (
        <section className="space-y-5">
            <div>
                <h2 className="text-lg font-semibold text-white">
                    Leave Requests
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                    Review and manage leave applications submitted by your staff.
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                {filters.map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                            setFilter(item.value);
                            setMessage("");
                            setError("");
                        }}
                        className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                            filter === item.value
                                ? "bg-emerald-500 text-zinc-950"
                                : "border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                        }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {message && (
                <p role="status" className="text-sm text-emerald-400">
                    {message}
                </p>
            )}

            {error && (
                <p role="alert" className="text-sm text-red-400">
                    {error}
                </p>
            )}

            {loading ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 py-12 text-center text-sm text-zinc-400">
                    Loading leave requests...
                </div>
            ) : requests.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 py-12 text-center">
                    <p className="text-sm text-zinc-300">
                        No {filter === "ALL" ? "" : filter.toLowerCase()} leave requests found.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {requests.map((request) => (
                        <article
                            key={request.id}
                            className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold text-white">
                                        {request.staff.fullName}
                                    </h3>
                                    <p className="mt-1 text-xs text-zinc-500">
                                        {request.staff.employeeId} · {request.staff.designation}
                                    </p>
                                </div>

                                <span
                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[request.status]}`}
                                >
                                    {request.status}
                                </span>
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <div>
                                    <p className="text-xs text-zinc-500">
                                        Leave type
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-200">
                                        {formatLeaveType(request.leaveType)}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-zinc-500">
                                        Applied on
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-200">
                                        {formatDateTime(request.createdAt)}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-zinc-500">
                                        From
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-200">
                                        {formatDate(request.startDate)}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-zinc-500">
                                        To
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-200">
                                        {formatDate(request.endDate)}
                                    </p>
                                </div>
                            </div>

                            {request.reason && (
                                <div className="mt-4">
                                    <p className="text-xs text-zinc-500">
                                        Staff reason
                                    </p>
                                    <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-300">
                                        {request.reason}
                                    </p>
                                </div>
                            )}

                            {request.status === "PENDING" ? (
                                <div className="mt-5 border-t border-zinc-800 pt-4">
                                    <label className="block text-sm text-zinc-300">
                                        Admin note (optional)
                                        <textarea
                                            value={adminNotes[request.id] || ""}
                                            onChange={(event) =>
                                                setAdminNotes((current) => ({
                                                    ...current,
                                                    [request.id]: event.target.value,
                                                }))
                                            }
                                            maxLength={2000}
                                            rows={2}
                                            placeholder="Add a note for the staff member..."
                                            className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-emerald-500"
                                        />
                                    </label>

                                    <div className="mt-3 flex flex-wrap gap-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                processRequest(request.id, "APPROVE")
                                            }
                                            disabled={processingId !== null}
                                            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {processingId === request.id
                                                ? "Processing..."
                                                : "Approve"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                processRequest(request.id, "REJECT")
                                            }
                                            disabled={processingId !== null}
                                            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            ) : request.adminNote ? (
                                <div className="mt-4 border-t border-zinc-800 pt-4">
                                    <p className="text-xs text-zinc-500">
                                        Admin note
                                    </p>
                                    <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-300">
                                        {request.adminNote}
                                    </p>
                                </div>
                            ) : null}
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

import ConfirmDialog from "./ConfirmDialog";

type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";
type LeaveFilter = LeaveStatus | "ALL";
type SortOrder = "newest" | "oldest";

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

const PAGE_SIZE = 8;

const filters: { label: string; value: LeaveFilter }[] = [
    { label: "All", value: "ALL" },
    { label: "Pending", value: "PENDING" },
    { label: "Approved", value: "APPROVED" },
    { label: "Rejected", value: "REJECTED" },
];

function getTotalPages(count: number) {
    return Math.max(1, Math.ceil(count / PAGE_SIZE));
}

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

function canRejectApprovedLeave(request: LeaveRequest) {
    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    return (
        request.status === "APPROVED" &&
        request.startDate.slice(0, 10) >= todayIST
    );
}

export default function AdminLeaveRequests() {
    const [filter, setFilter] = useState<LeaveFilter>("PENDING");
    const [requests, setRequests] = useState<LeaveRequest[]>([]);
    const [pages, setPages] = useState<Record<LeaveFilter, number>>({
        ALL: 1,
        PENDING: 1,
        APPROVED: 1,
        REJECTED: 1,
    });
    const [searchQuery, setSearchQuery] = useState("");
    const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
    const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<{
        id: string;
        action: "APPROVE" | "REJECT";
    } | null>(null);

    const fetchRequests = useCallback(async () => {
        setLoading(true);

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

            const fetched: LeaveRequest[] = result.leaveRequests || [];
            const fetchedTotalPages = getTotalPages(fetched.length);

            setRequests(fetched);

            // Keep this tab's page valid (e.g. last page emptied after an action)
            setPages((current) => {
                const clamped = Math.min(
                    Math.max(current[filter], 1),
                    fetchedTotalPages,
                );

                return current[filter] === clamped
                    ? current
                    : { ...current, [filter]: clamped };
            });
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Could not load leave requests.",
                { toastId: "leave-requests-load-error" },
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

        setProcessingId(leaveRequestId);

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

            toast.success(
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
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Could not update leave request.",
            );
        } finally {
            setProcessingId(null);
        }
    }

    async function confirmAction() {
        if (!pendingAction) return;

        const { id, action } = pendingAction;

        await processRequest(id, action);
        setPendingAction(null);
    }

    const statusStyles: Record<LeaveStatus, string> = {
        PENDING: "bg-amber-500/15 text-amber-400",
        APPROVED: "bg-emerald-500/15 text-emerald-400",
        REJECTED: "bg-red-500/15 text-red-400",
    };

    // Search + sort (client-side, applied to the selected tab's list)
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const visibleRequests = useMemo(() => {
        const matched =
            normalizedQuery === ""
                ? requests
                : requests.filter(
                      (request) =>
                          request.staff.fullName
                              .toLowerCase()
                              .includes(normalizedQuery) ||
                          request.staff.employeeId
                              .toLowerCase()
                              .includes(normalizedQuery),
                  );

        return [...matched].sort((a, b) => {
            const diff =
                (new Date(a.createdAt).getTime() || 0) -
                (new Date(b.createdAt).getTime() || 0);

            return sortOrder === "newest" ? -diff : diff;
        });
    }, [requests, normalizedQuery, sortOrder]);

    function resetAllPages() {
        setPages({
            ALL: 1,
            PENDING: 1,
            APPROVED: 1,
            REJECTED: 1,
        });
    }

    function handleSearchChange(value: string) {
        setSearchQuery(value);
        resetAllPages();
    }

    function handleSortChange(value: string) {
        setSortOrder(value === "oldest" ? "oldest" : "newest");
        resetAllPages();
    }

    // Pagination (client-side, independent page per tab)
    const totalPages = getTotalPages(visibleRequests.length);
    const currentPage = Math.min(Math.max(pages[filter], 1), totalPages);
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const paginatedRequests = visibleRequests.slice(
        startIndex,
        startIndex + PAGE_SIZE,
    );
    const showingFrom = visibleRequests.length === 0 ? 0 : startIndex + 1;
    const showingTo = startIndex + paginatedRequests.length;

    function goToPage(page: number) {
        const target = Math.min(Math.max(page, 1), totalPages);

        setPages((current) => ({ ...current, [filter]: target }));
    }

    return (
        <section className="w-full min-w-0 space-y-5">
            <div>
                <h2 className="text-lg font-semibold text-white">
                    Leave Requests
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                    Review and manage leave applications submitted by your staff.
                </p>
            </div>


<div className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-3">
    <p className="text-sm font-semibold text-white">
        Leave Policy
    </p>
    <p className="mt-1 text-xs leading-5 text-emerald-400">
        Paid Leave: Earned Leave (EL)
    </p>
    <p className="mt-1 text-xs leading-5 text-zinc-400">
        Unpaid Leave: Casual Leave (CL), Sick Leave (SL),
        Leave Without Pay (LWP)
    </p>
</div>


            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {filters.map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                            setFilter(item.value);
                        }}
                        className={`w-full rounded-lg px-4 py-2.5 text-center text-sm font-medium transition sm:w-auto sm:py-2 ${
                            filter === item.value
                                ? "bg-emerald-500 text-zinc-950"
                                : "border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                        }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                    >
                        <circle cx="9" cy="9" r="5.5" />
                        <path d="M13.5 13.5 17 17" />
                    </svg>

                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(event) =>
                            handleSearchChange(event.target.value)
                        }
                        placeholder="Search by name or employee ID..."
                        aria-label="Search leave requests by staff name or employee ID"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 pl-9 pr-10 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-emerald-500 sm:py-2"
                    />

                    {searchQuery !== "" && (
                        <button
                            type="button"
                            onClick={() => handleSearchChange("")}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 20 20"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                className="h-4 w-4"
                            >
                                <path d="M5 5l10 10M15 5L5 15" />
                            </svg>
                        </button>
                    )}
                </div>

                <select
                    value={sortOrder}
                    onChange={(event) => handleSortChange(event.target.value)}
                    aria-label="Sort leave requests"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-500 sm:w-52 sm:py-2"
                >
                    <option value="newest">Newest to Oldest</option>
                    <option value="oldest">Oldest to Newest</option>
                </select>
            </div>

            {loading ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center text-sm text-zinc-400">
                    Loading leave requests...
                </div>
            ) : requests.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center">
                    <p className="text-sm text-zinc-300">
                        No {filter === "ALL" ? "" : filter.toLowerCase()} leave requests found.
                    </p>
                </div>
            ) : visibleRequests.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center">
                    <p className="text-sm text-zinc-300">
                        No {filter === "ALL" ? "" : filter.toLowerCase()} leave requests match your search.
                    </p>
                </div>
            ) : (
                <>
                    <div className="space-y-4">
                        {paginatedRequests.map((request) => (
                            <article
                                key={request.id}
                                className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <h3 className="break-words font-semibold text-white">
                                            {request.staff.fullName}
                                        </h3>
                                        <p className="mt-1 break-words text-xs text-zinc-500">
                                            {request.staff.employeeId} · {request.staff.designation}
                                        </p>
                                    </div>

                                    <span
                                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[request.status]}`}
                                    >
                                        {request.status}
                                    </span>
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="min-w-0">
                                        <p className="text-xs text-zinc-500">
                                            Leave type
                                        </p>
                                        <p className="mt-1 break-words text-sm text-zinc-200">
                                            {formatLeaveType(request.leaveType)}
                                        </p>
                                    </div>

                                    <div className="min-w-0">
                                        <p className="text-xs text-zinc-500">
                                            Applied on
                                        </p>
                                        <p className="mt-1 break-words text-sm text-zinc-200">
                                            {formatDateTime(request.createdAt)}
                                        </p>
                                    </div>

                                    <div className="min-w-0">
                                        <p className="text-xs text-zinc-500">
                                            From
                                        </p>
                                        <p className="mt-1 break-words text-sm text-zinc-200">
                                            {formatDate(request.startDate)}
                                        </p>
                                    </div>

                                    <div className="min-w-0">
                                        <p className="text-xs text-zinc-500">
                                            To
                                        </p>
                                        <p className="mt-1 break-words text-sm text-zinc-200">
                                            {formatDate(request.endDate)}
                                        </p>
                                    </div>
                                </div>

                                {request.reason && (
                                    <div className="mt-4">
                                        <p className="text-xs text-zinc-500">
                                            Staff reason
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-300">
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

                                        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPendingAction({ id: request.id, action: "APPROVE" })
                                                }
                                                disabled={processingId !== null}
                                                className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2"
                                            >
                                                {processingId === request.id
                                                    ? "Processing..."
                                                    : "Approve"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPendingAction({ id: request.id, action: "REJECT" })
                                                }
                                                disabled={processingId !== null}
                                                className="w-full rounded-lg border border-red-500/40 px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                               ) : (
    <>
        {request.adminNote && (
            <div className="mt-4 border-t border-zinc-800 pt-4">
                <p className="text-xs text-zinc-500">
                    Admin note
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-300">
                    {request.adminNote}
                </p>
            </div>
        )}

        {canRejectApprovedLeave(request) && (
            <div className="mt-4 border-t border-zinc-800 pt-4">
                <button
                    type="button"
                    onClick={() =>
                        processRequest(request.id, "REJECT")
                    }
                    disabled={processingId !== null}
                    className="w-full rounded-lg border border-red-500/40 px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2"
                >
                    {processingId === request.id
                        ? "Processing..."
                        : "Reject Approved Leave"}
                </button>
            </div>
        )}
    </>
)}
                            </article>
                        ))}
                    </div>

                    {totalPages > 1 && (
                        <nav
                            aria-label="Leave requests pagination"
                            className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:flex-row sm:justify-between"
                        >
                            <p className="text-center text-xs text-zinc-400 sm:text-left sm:text-sm">
                                Showing {showingFrom}–{showingTo} of {visibleRequests.length}
                                <span className="mx-2 text-zinc-600">·</span>
                                Page {currentPage} of {totalPages}
                            </p>

                            <div className="flex w-full gap-3 sm:w-auto">
                                <button
                                    type="button"
                                    onClick={() => goToPage(currentPage - 1)}
                                    disabled={currentPage <= 1}
                                    className="flex-1 rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent sm:flex-none sm:py-2"
                                >
                                    Previous
                                </button>

                                <button
                                    type="button"
                                    onClick={() => goToPage(currentPage + 1)}
                                    disabled={currentPage >= totalPages}
                                    className="flex-1 rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent sm:flex-none sm:py-2"
                                >
                                    Next
                                </button>
                            </div>
                        </nav>
                    )}
                </>
            )}

            <ConfirmDialog
                open={pendingAction !== null}
                tone={pendingAction?.action === "REJECT" ? "danger" : "success"}
                title={
                    pendingAction?.action === "REJECT"
                        ? "Reject leave request?"
                        : "Approve leave request?"
                }
                message={
                    <p>
                        Are you sure you want to{" "}
                        {pendingAction?.action === "REJECT"
                            ? "reject"
                            : "approve"}{" "}
                        this leave request? The staff member will be notified of
                        the decision.
                    </p>
                }
                confirmLabel={
                    pendingAction?.action === "REJECT" ? "Reject" : "Approve"
                }
                loadingLabel="Processing..."
                loading={processingId !== null}
                onConfirm={confirmAction}
                onCancel={() => setPendingAction(null)}
            />
        </section>
    );
}
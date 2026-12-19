"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

type AttendanceRecord = {
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE" | "HOLIDAY";
    leaveType?: string | null;
    checkIn: string | null;
    checkOut: string | null;
};

type StaffHistory = {
    id: string;
    employeeId: string;
    fullName: string;
    designation: string | null;
    isActive: boolean;
    attendanceRecords: AttendanceRecord[];
};

type HistoryResponse = {
    month: string;
    staff: StaffHistory[];
};

type AttendanceStatus = AttendanceRecord["status"];

function getCurrentISTDate() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    return `${year}-${month}-${day}`;
}

function getCurrentISTMonth() {
    return getCurrentISTDate().slice(0, 7);
}

function getDaysInMonth(monthValue: string) {
    const [year, month] = monthValue.split("-").map(Number);
    return new Date(year, month, 0).getDate();
}

function formatDate(value: string) {
    const [year, month, day] = value.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        weekday: "short",
    });
}

function formatMonth(value: string) {
    const [year, month] = value.split("-").map(Number);

    return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
    });
}

function formatTime(value: string | null) {
    if (!value) return "—";

    return new Date(value).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
    });
}

const statusStyles: Record<AttendanceStatus, string> = {
    PRESENT: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    ABSENT: "bg-red-500/15 text-red-400 border-red-500/20",
    HALF_DAY: "bg-amber-500/15 text-amber-400 border-amber-500/20",
    LEAVE: "bg-violet-500/15 text-violet-400 border-violet-500/20",
    HOLIDAY: "bg-sky-500/15 text-sky-400 border-sky-500/20",
};

const statusLabels: Record<AttendanceStatus, string> = {
    PRESENT: "Present",
    ABSENT: "Absent",
    HALF_DAY: "Half Day",
    LEAVE: "Leave (L)",
    HOLIDAY: "Holiday (H)",
};

function getStatusLabel(record: AttendanceRecord) {
    const leaveType = record.leaveType ?? "";
    const baseLeaveType = leaveType.replace("_HALF", "");
    const isHalfDayLeave = leaveType.endsWith("_HALF");
    const hasPresent = record.status === "PRESENT";

    if (baseLeaveType === "EL") {
        const label = isHalfDayLeave
            ? "Half Day Paid Leave"
            : "Paid Leave";

        return isHalfDayLeave && hasPresent
            ? `${label} + Present`
            : label;
    }

    if (
        baseLeaveType === "CL" ||
        baseLeaveType === "SL" ||
        baseLeaveType === "LWP"
    ) {
        const label = isHalfDayLeave
            ? "Half Day Unpaid Leave"
            : "Unpaid Leave";

        return isHalfDayLeave && hasPresent
            ? `${label} + Present`
            : label;
    }

    return statusLabels[record.status];
}

type AttendanceSummary = {
    present: number;
    absent: number;
    paidHalfDay: number;
    unpaidHalfDay: number;
    paidLeave: number;
    unpaidLeave: number;
};

function getAttendanceSummary(
    records: AttendanceRecord[],
): AttendanceSummary {
    const counts: AttendanceSummary = {
        present: 0,
        absent: 0,
        paidHalfDay: 0,
        unpaidHalfDay: 0,
        paidLeave: 0,
        unpaidLeave: 0,
    };

    const paidHalfDayDates = new Set<string>();
    const unpaidHalfDayDates = new Set<string>();
    const paidLeaveDates = new Set<string>();
    const unpaidLeaveDates = new Set<string>();

    for (const record of records) {
        const leaveType = record.leaveType ?? "";
        const baseLeaveType = leaveType.replace("_HALF", "");
        const isHalfDayLeave = leaveType.endsWith("_HALF");
        const isPaidLeave = baseLeaveType === "EL";

        if (record.status === "PRESENT") counts.present++;
        if (record.status === "ABSENT") counts.absent++;

        if (isHalfDayLeave) {
            if (isPaidLeave) {
                paidHalfDayDates.add(record.date);
                unpaidHalfDayDates.delete(record.date);
            } else {
                if (!paidHalfDayDates.has(record.date)) {
                    unpaidHalfDayDates.add(record.date);
                }
            }
        } else if (record.status === "LEAVE") {
            if (isPaidLeave) {
                paidLeaveDates.add(record.date);
            } else {
                unpaidLeaveDates.add(record.date);
            }
        }

        if (
            record.status === "HALF_DAY" &&
            !isHalfDayLeave &&
            !leaveType
        ) {
            unpaidHalfDayDates.add(record.date);
        }
    }

    counts.paidHalfDay = paidHalfDayDates.size;
    counts.unpaidHalfDay = unpaidHalfDayDates.size;
    counts.paidLeave = paidLeaveDates.size;
    counts.unpaidLeave = unpaidLeaveDates.size;

    return counts;
}

const calendarInputClass =
    "min-w-0 max-w-full w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-medium text-zinc-900 outline-none [color-scheme:light] focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

const searchInputClass = `${calendarInputClass} placeholder:text-zinc-400`;

const STAFF_HISTORY_PER_PAGE = 8;
const RECORDS_PER_PAGE = 8;

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

// Case-insensitive partial match on staff name or employee ID.
// `query` must already be trimmed and lower-cased.
function matchesStaffSearch(member: StaffHistory, query: string) {
    if (!query) return true;

    return (
        member.fullName.toLowerCase().includes(query) ||
        member.employeeId.toLowerCase().includes(query)
    );
}

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

function getPageNumbers(page: number, totalPages: number): (number | "…")[] {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | "…")[] = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);

    if (start > 2) pages.push("…");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push("…");

    pages.push(totalPages);
    return pages;
}

function Pagination({
    page,
    totalItems,
    perPage,
    onChange,
    className = "",
}: {
    page: number;
    totalItems: number;
    perPage: number;
    onChange: (page: number) => void;
    className?: string;
}) {
    if (totalItems <= perPage) return null;

    const totalPages = Math.ceil(totalItems / perPage);
    const start = (page - 1) * perPage + 1;
    const end = Math.min(page * perPage, totalItems);

    const navBtn =
        "min-h-[40px] flex-1 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none";

    return (
        <div
            className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`}
        >
            <p className="text-center text-xs text-zinc-400 sm:text-left">
                Showing {start}–{end} of {totalItems}
            </p>

            <nav
                aria-label="Pagination"
                className="flex items-center gap-2 sm:justify-end"
            >
                <button
                    type="button"
                    className={navBtn}
                    disabled={page === 1}
                    onClick={() => onChange(page - 1)}
                >
                    Previous
                </button>

                {/* Mobile: compact label */}
                <span className="whitespace-nowrap px-1 text-xs text-zinc-400 sm:hidden">
                    {page} / {totalPages}
                </span>

                {/* Tablet / Desktop: numbered pages */}
                <div className="hidden items-center gap-1 sm:flex">
                    {getPageNumbers(page, totalPages).map((p, i) =>
                        p === "…" ? (
                            <span
                                key={`gap-${i}`}
                                className="px-1 text-zinc-500"
                            >
                                …
                            </span>
                        ) : (
                            <button
                                key={p}
                                type="button"
                                onClick={() => onChange(p)}
                                aria-current={p === page ? "page" : undefined}
                                className={`h-10 min-w-[40px] rounded-lg border px-3 text-sm font-medium transition ${
                                    p === page
                                        ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                                        : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                                }`}
                            >
                                {p}
                            </button>
                        ),
                    )}
                </div>

                <button
                    type="button"
                    className={navBtn}
                    disabled={page === totalPages}
                    onClick={() => onChange(page + 1)}
                >
                    Next
                </button>
            </nav>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function AdminAttendanceHistory() {
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedMonth, setSelectedMonth] = useState(getCurrentISTMonth);
    const [selectedDate, setSelectedDate] = useState(getCurrentISTDate);
    const [activeView, setActiveView] = useState<"staff" | "date">("staff");

    // Search queries (one per tab so each tab keeps its own search)
    const [staffSearch, setStaffSearch] = useState("");
    const [dateSearch, setDateSearch] = useState("");

    const [staff, setStaff] = useState<StaffHistory[]>([]);
    const [expandedStaffId, setExpandedStaffId] = useState<string | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const currentMonth = getCurrentISTMonth();
    const currentDate = getCurrentISTDate();

    // Per-staff page number for the expanded records table
    const [recordPages, setRecordPages] = useState<Record<string, number>>({});

    // Date-wise view automatically fetches the month belonging to selected date.
    const requestMonth =
        activeView === "date" ? selectedDate.slice(0, 7) : selectedMonth;

    const firstDateOfMonth = `${selectedMonth}-01`;

    const lastDateOfMonth = `${selectedMonth}-${String(
        getDaysInMonth(selectedMonth),
    ).padStart(2, "0")}`;

    const maxSelectableDate =
        selectedMonth === currentMonth ? currentDate : lastDateOfMonth;

    useEffect(() => {
        const controller = new AbortController();

        async function loadHistory() {
            setLoading(true);
            setError("");
            setExpandedStaffId(null);
            setRecordPages({});

            try {
                const response = await fetch(
                    `/api/admin/attendance?month=${requestMonth}`,
                    { signal: controller.signal },
                );

                const contentType = response.headers.get("content-type") || "";

                if (!contentType.includes("application/json")) {
                    throw new Error(
                        response.status === 404
                            ? "Attendance history API route not found. Please check the server."
                            : "Server returned an invalid response. Please try again.",
                    );
                }

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.error || "Could not load attendance history.",
                    );
                }

                const data = result as HistoryResponse;

                if (!Array.isArray(data.staff)) {
                    throw new Error("Invalid attendance history response.");
                }

                setStaff(data.staff);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                const message =
                    err instanceof Error
                        ? err.message
                        : "Could not load attendance history.";

                setError(message);
                toast.error(message, { toastId: "attendance-history-error" });

                setStaff([]);
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadHistory();

        return () => controller.abort();
    }, [requestMonth]);

    // Sort staff by employee ID (numeric-aware, so 001, 002, 010 stay in order)
    // and sort each member's records by date.
    const sortedStaff = useMemo(() => {
        return staff
            .map((member) => ({
                ...member,
                attendanceRecords: [...member.attendanceRecords].sort((a, b) =>
                    a.date.localeCompare(b.date),
                ),
            }))
            .sort((a, b) =>
                a.employeeId.localeCompare(b.employeeId, undefined, {
                    numeric: true,
                    sensitivity: "base",
                }),
            );
    }, [staff]);

    // Normalised search queries (trimmed + lower-cased)
    const normalizedStaffSearch = staffSearch.trim().toLowerCase();
    const normalizedDateSearch = dateSearch.trim().toLowerCase();

    // Staff-wise view: staff list after applying the search
    const filteredStaff = useMemo(
        () =>
            sortedStaff.filter((member) =>
                matchesStaffSearch(member, normalizedStaffSearch),
            ),
        [sortedStaff, normalizedStaffSearch],
    );

    const totalRecords = filteredStaff.reduce(
        (total, member) => total + member.attendanceRecords.length,
        0,
    );

    const recordsForSelectedDate = sortedStaff.flatMap((member) => {
        const record = member.attendanceRecords.find(
            (item) => item.date === selectedDate,
        );

        return record ? [{ member, record }] : [];
    });

    // Summary cards always show the full day's counts (not affected by search)
    const presentStaff = recordsForSelectedDate.filter(
        (item) => item.record.status === "PRESENT",
    );

    const absentStaff = recordsForSelectedDate.filter(
        (item) =>
            item.record.status === "ABSENT" || item.record.status === "LEAVE",
    );

    const halfDayStaff = recordsForSelectedDate.filter(
        (item) => item.record.status === "HALF_DAY",
    );

    // Date-wise view: records after applying the search (used for the lists)
    const filteredDateRecords = recordsForSelectedDate.filter((item) =>
        matchesStaffSearch(item.member, normalizedDateSearch),
    );

    const filteredPresentStaff = filteredDateRecords.filter(
        (item) => item.record.status === "PRESENT",
    );

    const filteredAbsentStaff = filteredDateRecords.filter(
        (item) =>
            item.record.status === "ABSENT" || item.record.status === "LEAVE",
    );

    const filteredHalfDayStaff = filteredDateRecords.filter(
        (item) => item.record.status === "HALF_DAY",
    );

    const filteredHolidayStaff = filteredDateRecords.filter(
        (item) => item.record.status === "HOLIDAY",
    );

    // Date-wise: order by group first, then slice, so groups stay consistent across pages.
    const orderedDateRecords = [
        ...filteredPresentStaff,
        ...filteredAbsentStaff,
        ...filteredHalfDayStaff,
        ...filteredHolidayStaff,
    ];

    // Pagination for both attendance history views
    const totalItems =
        activeView === "staff"
            ? filteredStaff.length
            : orderedDateRecords.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalItems / STAFF_HISTORY_PER_PAGE),
    );

    const safePage = Math.min(currentPage, totalPages);

    const startIndex = (safePage - 1) * STAFF_HISTORY_PER_PAGE;

    const paginatedStaff = filteredStaff.slice(
        startIndex,
        startIndex + STAFF_HISTORY_PER_PAGE,
    );

    const paginatedDateRecords = orderedDateRecords.slice(
        startIndex,
        startIndex + STAFF_HISTORY_PER_PAGE,
    );

    // True totals (across all pages) for the group badges
    const groupTotals: Record<string, number> = {
        PRESENT: filteredPresentStaff.length,
        ABSENT: filteredAbsentStaff.length,
        HALF_DAY: filteredHalfDayStaff.length,
        HOLIDAY: filteredHolidayStaff.length,
    };

    // A group is shown when it has members on the current page, or when it is
    // completely empty (so "No staff in this category." still appears).
    // Groups that have staff, but only on other pages, are hidden on this page.
    // While a search is active, completely empty groups are hidden to keep
    // the results clean.
    const dateGroups = (
        [
            {
                status: "PRESENT",
                title: "Present Staff",
                members: paginatedDateRecords.filter(
                    (item) => item.record.status === "PRESENT",
                ),
            },
            {
                status: "ABSENT",
                title: "Absent Staff",
                members: paginatedDateRecords.filter(
                    (item) =>
                        item.record.status === "ABSENT" ||
                        item.record.status === "LEAVE",
                ),
            },
            {
                status: "HALF_DAY",
                title: "Half Day Staff",
                members: paginatedDateRecords.filter(
                    (item) => item.record.status === "HALF_DAY",
                ),
            },
            {
                status: "HOLIDAY",
                title: "Holiday Staff",
                members: paginatedDateRecords.filter(
                    (item) => item.record.status === "HOLIDAY",
                ),
            },
        ] as const
    ).filter(
        (group) =>
            group.members.length > 0 ||
            (groupTotals[group.status] === 0 && !normalizedDateSearch),
    );

    function handleMonthChange(value: string) {
        if (!value) return;

        setSelectedMonth(value);
        setCurrentPage(1);
    }

    function handleDateChange(value: string) {
        if (!value) return;

        setSelectedDate(value);
        setCurrentPage(1);
    }

    function handleStaffSearchChange(value: string) {
        setStaffSearch(value);
        setCurrentPage(1);
    }

    function handleDateSearchChange(value: string) {
        setDateSearch(value);
        setCurrentPage(1);
    }

    function toggleStaff(staffId: string) {
        setExpandedStaffId((current) =>
            current === staffId ? null : staffId,
        );
    }

    return (
        <section className="w-full min-w-0 max-w-full space-y-5 sm:space-y-6">
            {/* Page Heading */}
            <div className="min-w-0">
                <h2 className="text-lg font-bold text-white sm:text-xl">
                    Past Attendance History
                </h2>

                <p className="mt-1 text-sm text-zinc-400">
                    Review staff attendance month-wise or date-wise.
                </p>
            </div>

            {/* View Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-4">
                <button
                    type="button"
                    onClick={() => {
                        setActiveView("staff");
                        setCurrentPage(1);
                    }}
                    className={`min-h-[44px] min-w-0 flex-1 rounded-xl px-3 py-2.5 text-center text-sm font-semibold leading-tight transition sm:flex-none sm:px-5 sm:py-3 ${
                        activeView === "staff"
                            ? "bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/10"
                            : "border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                >
                    Staff-wise History
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setActiveView("date");
                        setCurrentPage(1);
                    }}
                    className={`min-h-[44px] min-w-0 flex-1 rounded-xl px-3 py-2.5 text-center text-sm font-semibold leading-tight transition sm:flex-none sm:px-5 sm:py-3 ${
                        activeView === "date"
                            ? "bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/10"
                            : "border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                >
                    Date-wise Summary
                </button>
            </div>

            {/* Staff-wise Month Selector */}
            {activeView === "staff" && (
                <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="min-w-0">
                        <h3 className="font-semibold text-white">
                            Monthly Staff History
                        </h3>

                        <p className="mt-1 text-sm text-zinc-400">
                            Choose a month to view each staff member&apos;s records.
                        </p>
                    </div>

                    <div className="w-full min-w-0 sm:w-auto sm:shrink-0">
                        <label
                            htmlFor="attendance-history-month"
                            className="mb-2 block text-xs font-medium text-zinc-400"
                        >
                            Select Month
                        </label>

                        <input
                            id="attendance-history-month"
                            type="month"
                            value={selectedMonth}
                            max={currentMonth}
                            onChange={(event) =>
                                handleMonthChange(event.target.value)
                            }
                            className={`${calendarInputClass} sm:w-56`}
                        />
                    </div>
                </div>
            )}

            {/* Staff-wise Search */}
            {activeView === "staff" && (
                <div className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-6">
                    <label
                        htmlFor="attendance-history-staff-search"
                        className="mb-2 block text-xs font-medium text-zinc-400"
                    >
                        Search Staff
                    </label>

                    <input
                        id="attendance-history-staff-search"
                        type="search"
                        value={staffSearch}
                        autoComplete="off"
                        placeholder="Search by name or employee ID"
                        onChange={(event) =>
                            handleStaffSearchChange(event.target.value)
                        }
                        className={`${searchInputClass} sm:max-w-md`}
                    />
                </div>
            )}

            {/* Loading and Error */}
            {loading ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-12 text-center text-sm text-zinc-400 sm:py-16">
                    Loading attendance history...
                </div>
            ) : error ? (
                <div className="break-words rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400 sm:p-5">
                    {error}
                </div>
            ) : (
                <>
                    {/* STAFF-WISE HISTORY */}
                    {activeView === "staff" && (
                        <div className="min-w-0 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-white">
                                        {formatMonth(selectedMonth)}
                                    </p>

                                    <p className="mt-1 text-xs text-zinc-500">
                                        {normalizedStaffSearch
                                            ? `${filteredStaff.length} of ${sortedStaff.length}`
                                            : sortedStaff.length}{" "}
                                        staff members
                                    </p>
                                </div>

                                <p className="text-sm text-zinc-400">
                                    {totalRecords} attendance records
                                </p>
                            </div>

                            {sortedStaff.length === 0 ? (
                                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-12 text-center sm:py-16">
                                    <p className="font-medium text-zinc-300">
                                        No staff members found.
                                    </p>
                                </div>
                            ) : filteredStaff.length === 0 ? (
                                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-12 text-center sm:py-16">
                                    <p className="font-medium text-zinc-300">
                                        No staff match your search.
                                    </p>

                                    <p className="mt-2 break-words text-xs text-zinc-500">
                                        Try a different name or employee ID.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {paginatedStaff.map((member) => {
                                        const isExpanded =
                                            expandedStaffId === member.id;

                                        const recordPage = Math.min(
                                            recordPages[member.id] ?? 1,
                                            Math.max(
                                                1,
                                                Math.ceil(
                                                    member.attendanceRecords
                                                        .length /
                                                        RECORDS_PER_PAGE,
                                                ),
                                            ),
                                        );

                                        const pagedRecords =
                                            member.attendanceRecords.slice(
                                                (recordPage - 1) *
                                                    RECORDS_PER_PAGE,
                                                recordPage * RECORDS_PER_PAGE,
                                            );

                                        return (
                                            <div
                                                key={member.id}
                                                className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70"
                                            >
                                                {/* Accordion Header */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleStaff(member.id)
                                                    }
                                                    aria-expanded={isExpanded}
                                                    className="flex min-h-[56px] w-full items-start justify-between gap-3 px-4 py-4 text-left transition hover:bg-zinc-800/50 sm:items-center sm:px-6"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                                            <h3 className="min-w-0 break-words font-semibold text-white">
                                                                {member.fullName}
                                                            </h3>

                                                            {!member.isActive && (
                                                                <span className="shrink-0 rounded-lg border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-400">
                                                                    Inactive
                                                                </span>
                                                            )}
                                                        </div>

                                                        <p className="mt-1 break-words text-xs text-zinc-500">
                                                            {member.employeeId}
                                                            {member.designation
                                                                ? ` · ${member.designation}`
                                                                : ""}
                                                        </p>

                                                        {/* Mobile: record count sits under the name so it never squeezes it */}
                                                        <p className="mt-1.5 text-xs text-zinc-400 sm:hidden">
                                                            {member.attendanceRecords.length}{" "}
                                                            records
                                                        </p>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-3">
                                                        <span className="hidden whitespace-nowrap text-xs text-zinc-400 sm:inline">
                                                            {member.attendanceRecords.length}{" "}
                                                            records
                                                        </span>

                                                        <span
                                                            className={`flex h-8 w-8 items-center justify-center text-lg text-zinc-400 transition-transform ${
                                                                isExpanded
                                                                    ? "rotate-180"
                                                                    : ""
                                                            }`}
                                                        >
                                                            ▾
                                                        </span>
                                                    </div>
                                                </button>

                                                {/* Accordion Content */}
                                                {isExpanded && (
                                                    <div className="border-t border-zinc-800">
                                                        {/* Monthly Attendance Summary */}
<div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-4 sm:p-5">
    {(() => {
        const counts = getAttendanceSummary(
            member.attendanceRecords,
        );

        const totalHalfDay =
            counts.paidHalfDay + counts.unpaidHalfDay;

        const totalLeave =
            counts.paidLeave + counts.unpaidLeave;


        return (
            <>
                {/* Present */}
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4">
                    <p className="text-xs font-semibold text-emerald-400">
                        Present
                    </p>
                    <p className="mt-2 text-3xl font-bold text-emerald-400">
                        {counts.present}
                    </p>
                </div>

                {/* Absent */}
                <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.06] p-4">
                    <p className="text-xs font-semibold text-red-400">
                        Absent
                    </p>
                    <p className="mt-2 text-3xl font-bold text-red-400">
                        {counts.absent}
                    </p>
                </div>

                {/* Half Day */}
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
                    <p className="text-xs font-semibold text-amber-400">
                        Half Day
                    </p>

                    <p className="mt-2 text-3xl font-bold text-amber-400">
                        {totalHalfDay}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        <span className="text-emerald-400">
                            Paid: {counts.paidHalfDay}
                        </span>
                        <span className="text-red-400">
                            Unpaid: {counts.unpaidHalfDay}
                        </span>
                    </div>
                </div>

                {/* Leave */}
                <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-4">
                    <p className="text-xs font-semibold text-violet-400">
                        Leave
                    </p>

                    <p className="mt-2 text-3xl font-bold text-violet-400">
                        {totalLeave}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        <span className="text-emerald-400">
                            Paid: {counts.paidLeave}
                        </span>
                        <span className="text-red-400">
                            Unpaid: {counts.unpaidLeave}
                        </span>
                    </div>


                </div>
            </>
        );
    })()}
</div>
                                                        {member.attendanceRecords
                                                            .length === 0 ? (
                                                            <p className="px-4 py-8 text-center text-sm text-zinc-500">
                                                                No attendance
                                                                records for this
                                                                month.
                                                            </p>
                                                        ) : (
                                                            <>
                                                                {/* Mobile: card layout (every field preserved) */}
                                                                <div className="space-y-2 p-3 md:hidden">
                                                                    {pagedRecords.map(
                                                                        (record) => (
                                                                            <div
                                                                                key={record.date}
                                                                                className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3"
                                                                            >
                                                                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                                                                    <p className="min-w-0 text-sm font-medium text-zinc-200">
                                                                                        {formatDate(
                                                                                            record.date,
                                                                                        )}
                                                                                    </p>

                                                                                    <span
                                                                                        className={`inline-flex shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold ${statusStyles[record.status]}`}
                                                                                    >
                                                                                        {getStatusLabel(
                                                                                            record,
                                                                                        )}
                                                                                    </span>
                                                                                </div>

                                                                                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-zinc-800 pt-3">
                                                                                    <div className="min-w-0">
                                                                                        <p className="text-[11px] font-medium text-zinc-500">
                                                                                            Check In
                                                                                        </p>

                                                                                        <p className="mt-0.5 text-sm text-zinc-300">
                                                                                            {formatTime(
                                                                                                record.checkIn,
                                                                                            )}
                                                                                        </p>
                                                                                    </div>

                                                                                    <div className="min-w-0">
                                                                                        <p className="text-[11px] font-medium text-zinc-500">
                                                                                            Check Out
                                                                                        </p>

                                                                                        <p className="mt-0.5 text-sm text-zinc-300">
                                                                                            {formatTime(
                                                                                                record.checkOut,
                                                                                            )}
                                                                                        </p>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                </div>

                                                                {/* Tablet / Desktop: table (scrolls inside its own container if needed) */}
                                                                <div className="hidden max-w-full overflow-x-auto md:block">
                                                                    <table className="w-full min-w-[620px] text-left text-sm">
                                                                        <thead className="bg-zinc-950/50 text-xs text-zinc-500">
                                                                            <tr>
                                                                                <th className="px-4 py-3 font-medium sm:px-6">
                                                                                    Date
                                                                                </th>

                                                                                <th className="px-4 py-3 font-medium">
                                                                                    Status
                                                                                </th>

                                                                                <th className="px-4 py-3 font-medium">
                                                                                    Check In
                                                                                </th>

                                                                                <th className="px-4 py-3 font-medium">
                                                                                    Check Out
                                                                                </th>
                                                                            </tr>
                                                                        </thead>

                                                                        <tbody className="divide-y divide-zinc-800">
                                                                            {pagedRecords.map(
                                                                                (record) => (
                                                                                    <tr
                                                                                        key={record.date}
                                                                                    >
                                                                                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300 sm:px-6">
                                                                                            {formatDate(
                                                                                                record.date,
                                                                                            )}
                                                                                        </td>

                                                                                        <td className="px-4 py-3">
                                                                                            <span
                                                                                                className={`inline-flex whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold ${statusStyles[record.status]}`}
                                                                                            >
                                                                                                {getStatusLabel(
                                                                                                    record,
                                                                                                )}
                                                                                            </span>
                                                                                        </td>

                                                                                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                                                                                            {formatTime(
                                                                                                record.checkIn,
                                                                                            )}
                                                                                        </td>

                                                                                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                                                                                            {formatTime(
                                                                                                record.checkOut,
                                                                                            )}
                                                                                        </td>
                                                                                    </tr>
                                                                                ),
                                                                            )}
                                                                        </tbody>
                                                                    </table>
                                                                </div>

                                                                {/* Per-staff records pagination */}
                                                                <Pagination
                                                                    page={recordPage}
                                                                    totalItems={
                                                                        member
                                                                            .attendanceRecords
                                                                            .length
                                                                    }
                                                                    perPage={
                                                                        RECORDS_PER_PAGE
                                                                    }
                                                                    onChange={(p) =>
                                                                        setRecordPages(
                                                                            (prev) => ({
                                                                                ...prev,
                                                                                [member.id]:
                                                                                    p,
                                                                            }),
                                                                        )
                                                                    }
                                                                    className="border-t border-zinc-800 px-4 py-4 sm:px-6"
                                                                />
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* DATE-WISE SUMMARY */}
                    {activeView === "date" && (
                        <div className="min-w-0 space-y-5">
                            {/* Date Picker - No separate month selector */}
                            <div className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-6">
                                <label
                                    htmlFor="attendance-history-date"
                                    className="mb-2 block text-xs font-medium text-zinc-400"
                                >
                                    Select Date
                                </label>

                                <input
                                    id="attendance-history-date"
                                    type="date"
                                    value={selectedDate}
                                    max={currentDate}
                                    onChange={(event) =>
                                        handleDateChange(event.target.value)
                                    }
                                    className={`${calendarInputClass} sm:w-64`}
                                />

                                <p className="mt-3 text-sm text-zinc-400">
                                    {formatDate(selectedDate)}
                                </p>

                                {/* Date-wise Search */}
                                <div className="mt-4 min-w-0 border-t border-zinc-800 pt-4">
                                    <label
                                        htmlFor="attendance-history-date-search"
                                        className="mb-2 block text-xs font-medium text-zinc-400"
                                    >
                                        Search Staff
                                    </label>

                                    <input
                                        id="attendance-history-date-search"
                                        type="search"
                                        value={dateSearch}
                                        autoComplete="off"
                                        placeholder="Search by name or employee ID"
                                        onChange={(event) =>
                                            handleDateSearchChange(
                                                event.target.value,
                                            )
                                        }
                                        className={`${searchInputClass} sm:max-w-md`}
                                    />
                                </div>
                            </div>

                            {/* Summary Counts: three compact columns on every screen size */}
                            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                <div className="min-w-0 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3 sm:p-5">
                                    <p className="truncate text-xs font-medium text-emerald-400 sm:text-sm">
                                        Present
                                    </p>

                                    <p className="mt-1 text-2xl font-bold text-emerald-400 sm:mt-2 sm:text-3xl">
                                        {presentStaff.length}
                                    </p>
                                </div>

                                <div className="min-w-0 rounded-2xl border border-red-500/20 bg-red-500/5 p-3 sm:p-5">
                                    <p className="truncate text-xs font-medium text-red-400 sm:text-sm">
                                        Absent
                                    </p>

                                    <p className="mt-1 text-2xl font-bold text-red-400 sm:mt-2 sm:text-3xl">
                                        {absentStaff.length}
                                    </p>
                                </div>

                                <div className="min-w-0 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3 sm:p-5">
                                    <p className="truncate text-xs font-medium text-amber-400 sm:text-sm">
                                        Half Day
                                    </p>

                                    <p className="mt-1 text-2xl font-bold text-amber-400 sm:mt-2 sm:text-3xl">
                                        {halfDayStaff.length}
                                    </p>
                                </div>
                            </div>

                            {recordsForSelectedDate.length === 0 ? (
                                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-10 text-center sm:py-12">
                                    <p className="font-medium text-zinc-300">
                                        No attendance records for this date.
                                    </p>

                                    <p className="mt-2 text-xs text-zinc-500">
                                        No attendance records or approved leaves
                                        for this date.
                                    </p>
                                </div>
                            ) : filteredDateRecords.length === 0 ? (
                                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4 py-10 text-center sm:py-12">
                                    <p className="font-medium text-zinc-300">
                                        No staff match your search.
                                    </p>

                                    <p className="mt-2 break-words text-xs text-zinc-500">
                                        Try a different name or employee ID for
                                        this date.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {dateGroups.map((group) => (
                                        <div
                                            key={group.status}
                                            className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70"
                                        >
                                            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-4 sm:px-6">
                                                <h3 className="min-w-0 font-semibold text-white">
                                                    {group.title}
                                                </h3>

                                                <span
                                                    className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold ${statusStyles[group.status]}`}
                                                >
                                                    {groupTotals[group.status]}
                                                </span>
                                            </div>

                                            {group.members.length === 0 ? (
                                                <p className="px-4 py-5 text-sm text-zinc-500 sm:px-6">
                                                    No staff in this category.
                                                </p>
                                            ) : (
                                                <div className="divide-y divide-zinc-800">
                                                    {group.members.map(
                                                        ({ member, record }) => (
                                                            <div
                                                                key={member.id}
                                                                className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6"
                                                            >
                                                                <div className="min-w-0 sm:flex-1">
                                                                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                                                        <p className="min-w-0 break-words font-medium text-white">
                                                                            {member.fullName}
                                                                        </p>

                                                                        {!member.isActive && (
                                                                            <span className="shrink-0 rounded-lg border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-400">
                                                                                Inactive
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <p className="mt-1 break-words text-xs text-zinc-500">
                                                                        {member.employeeId}
                                                                        {member.designation
                                                                            ? ` · ${member.designation}`
                                                                            : ""}
                                                                    </p>

                                                                    {record.status ===
                                                                        "LEAVE" ||
                                                                    record.leaveType ? (
                                                                        <span
                                                                            className={`mt-2 inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                                                                record.leaveType?.replace(
                                                                                    "_HALF",
                                                                                    "",
                                                                                ) ===
                                                                                "EL"
                                                                                    ? "border-emerald-500/20 bg-emerald-500/15 text-emerald-400"
                                                                                    : "border-amber-500/20 bg-amber-500/15 text-amber-400"
                                                                            }`}
                                                                        >
                                                                            {getStatusLabel(
                                                                                record,
                                                                            )}
                                                                        </span>
                                                                    ) : null}
                                                                </div>

                                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-left text-xs text-zinc-400 sm:block sm:shrink-0 sm:text-right">
                                                                    <p className="whitespace-nowrap">
                                                                        In:{" "}
                                                                        {formatTime(
                                                                            record.checkIn,
                                                                        )}
                                                                    </p>

                                                                    <p className="whitespace-nowrap sm:mt-1">
                                                                        Out:{" "}
                                                                        {formatTime(
                                                                            record.checkOut,
                                                                        )}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Main list pagination (staff list or date-wise list) */}
                    <Pagination
                        page={safePage}
                        totalItems={totalItems}
                        perPage={STAFF_HISTORY_PER_PAGE}
                        onChange={(p) => {
                            setCurrentPage(p);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="mt-6 border-t border-zinc-800 pt-5"
                    />
                </>
            )}
        </section>
    );
}

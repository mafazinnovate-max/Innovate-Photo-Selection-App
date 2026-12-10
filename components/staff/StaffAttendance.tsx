"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

import {
    SplitStatCard,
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

const RECORDS_PER_PAGE = 6;
const EMPTY_SUMMARY = { present: 0, absent: 0, halfDay: 0, totalRecords: 0 };
const PURPLE_TAG = "bg-[rgba(190,150,255,.16)] text-purple-300";
const CYAN_TAG = "bg-[rgba(100,200,220,.16)] text-cyan-300";
const ROW_TAG = `${tagBase} !px-3.5 !py-1.5 !text-[13px]`;

type Attendance = {
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY";
    checkIn: string | null;
    checkOut: string | null;
};

type ApprovedLeave = {
    id: string;
    leaveType: string;
    startDate: string;
    endDate: string;
};

type HistoryRecord = {
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY" | "HOLIDAY";
    checkIn: string | null;
    checkOut: string | null;
};

type DailyHistoryItem = {
    date: string;
    status: HistoryRecord["status"] | "ON_LEAVE" | "ON_EARNED_LEAVE";
    checkIn: string | null;
    checkOut: string | null;
    leaveType?: string;
};

function getTodayIST() {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getCurrentISTMonth() {
    return getTodayIST().slice(0, 7);
}

function isEarned(type: string) {
    return type.replace("_HALF", "") === "EL";
}

function leaveName(type = "") {
    return isEarned(type) ? "Earned Leave" : "Leave";
}

function formatTime(value: string | null) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    }).format(new Date(value));
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "UTC",
        weekday: "short",
        day: "2-digit",
        month: "short",
    }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`));
}

function getDailyHistory(
    records: HistoryRecord[],
    approvedLeaves: ApprovedLeave[],
    month: string,
): DailyHistoryItem[] {
    const items = new Map<string, DailyHistoryItem>();
    const [year, monthNumber] = month.split("-").map(Number);
    const monthStart = Date.UTC(year, monthNumber - 1, 1);
    const monthEnd = Date.UTC(year, monthNumber, 1) - 86400000;

    for (const leave of approvedLeaves) {
        const start = Math.max(new Date(leave.startDate).getTime(), monthStart);
        const end = Math.min(new Date(leave.endDate).getTime(), monthEnd);

        for (let time = start; time <= end; time += 86400000) {
            const date = new Date(time).toISOString().slice(0, 10);

            if (!items.has(date)) {
                items.set(date, {
                    date,
                    status: isEarned(leave.leaveType)
                        ? "ON_EARNED_LEAVE"
                        : "ON_LEAVE",
                    checkIn: null,
                    checkOut: null,
                    leaveType: leave.leaveType,
                });
            }
        }
    }

    // Preserve approved leave information when attendance exists.
    for (const record of records) {
        const date = record.date.slice(0, 10);

        items.set(date, {
            date,
            status: record.status,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            leaveType: items.get(date)?.leaveType,
        });
    }

    return Array.from(items.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
    );
}

const STATUS: Record<
    DailyHistoryItem["status"],
    { label: string; tag: string; cell: string }
> = {
    PRESENT: {
        label: "Present",
        tag: tone.g.tag,
        cell: "bg-[rgba(95,211,160,.16)] text-[var(--sp-g)]",
    },
    ABSENT: {
        label: "Absent",
        tag: tone.r.tag,
        cell: "bg-[rgba(255,138,128,.16)] text-[var(--sp-r)]",
    },
    HALF_DAY: {
        label: "Half day",
        tag: tone.y.tag,
        cell: "bg-[rgba(255,201,60,.16)] text-[var(--sp-y)]",
    },
    ON_LEAVE: {
        label: "Leave",
        tag: tone.bl.tag,
        cell: "bg-[rgba(125,180,255,.16)] text-[var(--sp-bl)]",
    },
    ON_EARNED_LEAVE: {
        label: "Earned Leave",
        tag: PURPLE_TAG,
        cell: PURPLE_TAG,
    },
    HOLIDAY: { label: "Holiday", tag: CYAN_TAG, cell: CYAN_TAG },
};

function useClock() {
    const [now, setNow] = useState<Date | null>(null);

    useEffect(() => {
        setNow(new Date());
        const timer = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(timer);
    }, []);

    return now;
}

export default function StaffAttendance() {
    const [attendance, setAttendance] = useState<Attendance | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState(getCurrentISTMonth);
    const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);
    const [approvedLeaves, setApprovedLeaves] = useState<ApprovedLeave[]>([]);
    const [summary, setSummary] = useState(EMPTY_SUMMARY);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyError, setHistoryError] = useState("");
    const [page, setPage] = useState(1);
    const latestRequest = useRef(0);
    const now = useClock();

    async function loadAttendance() {
        setLoading(true);

        try {
            const response = await fetch("/api/staff/attendance", {
                cache: "no-store",
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load attendance.");
            }

            setAttendance(data.attendance ?? null);
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Unable to load attendance.",
                { toastId: "staff-attendance-load-error" },
            );
        } finally {
            setLoading(false);
        }
    }

    const loadHistory = useCallback(async () => {
        const requestId = ++latestRequest.current;
        setHistoryLoading(true);
        setHistoryError("");

        try {
            const response = await fetch(
                `/api/staff/attendance/history?month=${selectedMonth}`,
                { cache: "no-store" },
            );
            const data = await response.json();

            // A newer request has started, so ignore this one.
            if (requestId !== latestRequest.current) return;

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to load attendance history.",
                );
            }

            setHistoryRecords(data.records ?? []);
            setApprovedLeaves(data.approvedLeaves ?? []);
            setSummary(data.summary ?? EMPTY_SUMMARY);
        } catch (err) {
            if (requestId !== latestRequest.current) return;

            const message =
                err instanceof Error
                    ? err.message
                    : "Unable to load attendance history.";

            setHistoryError(message);
            toast.error(message, { toastId: "staff-history-load-error" });
        } finally {
            if (requestId === latestRequest.current) setHistoryLoading(false);
        }
    }, [selectedMonth]);

    useEffect(() => {
        void loadAttendance();
    }, []);

    useEffect(() => {
        void loadHistory();
    }, [loadHistory]);

    async function submitAttendance(action: "check-in" | "check-out") {
        setBusy(true);

        try {
            const response = await fetch("/api/staff/attendance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update attendance.");
            }

            setAttendance(data.attendance);
            toast.success(
                action === "check-in"
                    ? "Checked in successfully."
                    : "Checked out successfully.",
            );
            void loadHistory();
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Unable to update attendance.",
            );
        } finally {
            setBusy(false);
        }
    }

    const isBlockedByAdmin =
        attendance?.status === "ABSENT" || attendance?.status === "HALF_DAY";
    const canCheckIn = !busy && !loading && !attendance?.checkIn;
    const canCheckOut =
        !busy && !loading && Boolean(attendance?.checkIn) && !attendance?.checkOut;

    const dailyHistory = getDailyHistory(
        historyRecords,
        approvedLeaves,
        selectedMonth,
    );
    const paidLeaveDays = dailyHistory.filter(
        (item) => item.status === "ON_EARNED_LEAVE",
    ).length;
    const unpaidLeaveDays = dailyHistory.filter(
        (item) => item.status === "ON_LEAVE",
    ).length;

    const totalPages = Math.max(
        1,
        Math.ceil(dailyHistory.length / RECORDS_PER_PAGE),
    );
    const currentPage = Math.min(page, totalPages);
    const pageStart = (currentPage - 1) * RECORDS_PER_PAGE;
    const pagedHistory = dailyHistory.slice(
        pageStart,
        pageStart + RECORDS_PER_PAGE,
    );

    const statusByDate = new Map(
        dailyHistory.map((item) => [item.date, item.status]),
    );
    const [calYear, calMonth] = selectedMonth.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();
    // Monday-first calendar: Sunday (0) becomes column 6.
    const leadingBlanks =
        (new Date(Date.UTC(calYear, calMonth - 1, 1)).getUTCDay() + 6) % 7;
    const today = getTodayIST();
    const todayStatus = statusByDate.get(today);

    let heroStatus = "Not checked in yet";
    let heroStatusTone = "text-[var(--sp-mu)]";

    if (isBlockedByAdmin) {
        heroStatus = "Marked by admin. Contact your admin to change it.";
        heroStatusTone = "text-[var(--sp-y)]";
    } else if (attendance?.checkIn && attendance.checkOut) {
        heroStatus = "Day complete";
        heroStatusTone = "text-[var(--sp-g)]";
    } else if (attendance?.checkIn) {
        heroStatus = "Checked in · check-out pending";
        heroStatusTone = "text-[var(--sp-g)]";
    } else if (
        todayStatus === "ON_LEAVE" ||
        todayStatus === "ON_EARNED_LEAVE"
    ) {
        heroStatus = "You have approved leave today";
        heroStatusTone = "text-[var(--sp-bl)]";
    }

    const clockText = now ? formatTime(now.toISOString()) : "--:--";
    const dateText = now ? formatDate(today) : "Today";

    return (
        <div className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
            {/* Hero: clock and check in / out */}
            <div
                className={`${card} col-span-2 justify-between gap-5 bg-gradient-to-br from-[var(--sp-s)] to-[#23211A] min-[900px]:col-span-4 min-[900px]:flex-row min-[900px]:items-center min-[900px]:p-7`}
            >
                <div>
                    <div className={label}>Today · {dateText}</div>
                    <div className={`${display} mt-1.5 text-4xl font-bold min-[900px]:text-5xl`}>
                        {clockText}
                    </div>
                    <div className={`mt-2 text-sm ${heroStatusTone}`}>
                        {loading ? "Loading attendance…" : heroStatus}
                    </div>
                    {attendance?.checkIn && (
                        <div className={`${label} mt-1`}>
                            In {formatTime(attendance.checkIn)} · Out{" "}
                            {formatTime(attendance.checkOut)}
                        </div>
                    )}
                </div>

                {!isBlockedByAdmin && (
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => void submitAttendance("check-in")}
                            disabled={!canCheckIn}
                            className={`${attendance?.checkIn ? btnGhost : btnPrimary} flex-1 min-[900px]:w-44 min-[900px]:flex-none`}
                        >
                            {busy && !attendance?.checkIn
                                ? "Please wait…"
                                : attendance?.checkIn
                                  ? "Checked in"
                                  : "Check in"}
                        </button>
                        <button
                            type="button"
                            onClick={() => void submitAttendance("check-out")}
                            disabled={!canCheckOut}
                            className={`${attendance?.checkIn && !attendance.checkOut ? btnPrimary : btnGhost} flex-1 min-[900px]:w-44 min-[900px]:flex-none`}
                        >
                            {busy && attendance?.checkIn
                                ? "Please wait…"
                                : attendance?.checkOut
                                  ? "Checked out"
                                  : "Check out"}
                        </button>
                    </div>
                )}
            </div>

            {/* Month totals */}
            <div className="col-span-2 grid grid-cols-2 gap-2.5 min-[900px]:col-span-4 min-[900px]:grid-cols-4 min-[900px]:gap-3">
                <StatCard tone="g" value={summary.present} dimZero className="min-h-[156px]">
                    Present
                </StatCard>
                <StatCard tone="r" value={summary.absent} dimZero className="min-h-[156px]">
                    Absent
                </StatCard>
                <StatCard tone="y" value={summary.halfDay} dimZero className="min-h-[156px]">
                    Half day
                </StatCard>
                <SplitStatCard
                    title="Leave"
                    paid={paidLeaveDays}
                    unpaid={unpaidLeaveDays}
                />
            </div>

            {/* Calendar */}
            <div className={`${card} col-span-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className={`${display} text-xl font-semibold`}>Calendar</h2>
                    <input
                        type="month"
                        aria-label="Select month"
                        value={selectedMonth}
                        onChange={(event) => {
                            if (!event.target.value) return;

                            setSelectedMonth(event.target.value);
                            setPage(1);
                        }}
                        max={getCurrentISTMonth()}
                        className={`${field} !h-10 !w-auto !px-3`}
                    />
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--sp-mu)]">
                    <span className="text-[var(--sp-g)]">● Present</span>
                    <span className="text-[var(--sp-bl)]">● Leave</span>
                    <span className="text-purple-300">● Earned Leave</span>
                    <span className="text-cyan-300">● Holiday</span>
                    <span className="text-[var(--sp-y)]">● Half day</span>
                    <span className="text-[var(--sp-r)]">● Absent</span>
                    <span className="text-[var(--sp-y)]">○ Today</span>
                </div>

                {historyLoading ? (
                    <p className="mt-6 text-sm text-[var(--sp-mu)]">
                        Loading monthly history…
                    </p>
                ) : historyError ? (
                    <p role="alert" className="mt-6 text-sm text-[var(--sp-r)]">
                        {historyError}
                    </p>
                ) : (
                    <div className="mt-5">
                        <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-[var(--sp-mu)]">
                            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                                <div key={day}>{day}</div>
                            ))}
                        </div>
                        <div className="mt-2 grid auto-rows-[40px] grid-cols-7 gap-1.5 min-[900px]:auto-rows-[52px]">
                            {Array.from({ length: leadingBlanks }).map((_, i) => (
                                <div key={`blank-${i}`} />
                            ))}
                            {Array.from({ length: daysInMonth }).map((_, i) => {
                                const day = i + 1;
                                const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                                const status = statusByDate.get(iso);

                                return (
                                    <div
                                        key={iso}
                                        title={status ? STATUS[status].label : undefined}
                                        className={`flex items-center justify-center rounded-[10px] text-sm font-medium ${
                                            status
                                                ? STATUS[status].cell
                                                : "bg-[var(--sp-s2)] text-[var(--sp-mu)]"
                                        } ${
                                            iso === today
                                                ? "outline outline-2 -outline-offset-2 outline-[var(--sp-y)]"
                                                : ""
                                        } ${iso > today ? "opacity-40" : ""}`}
                                    >
                                        {day}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Daily records */}
            <div className={`${card} col-span-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className={`${display} text-xl font-semibold`}>
                        Daily records
                    </h2>
                    {!historyLoading && dailyHistory.length > 0 && (
                        <span className="text-sm text-[var(--sp-mu)]">
                            {pageStart + 1}–{pageStart + pagedHistory.length} of{" "}
                            {dailyHistory.length}
                        </span>
                    )}
                </div>

                {historyLoading ? (
                    <p className="mt-4 text-sm text-[var(--sp-mu)]">Loading…</p>
                ) : historyError ? (
                    <p className="mt-4 text-sm text-[var(--sp-r)]">{historyError}</p>
                ) : dailyHistory.length === 0 ? (
                    <p className="mt-4 text-sm text-[var(--sp-mu)]">
                        No attendance or approved leave for this month yet.
                    </p>
                ) : (
                    <>
                        <div className="mt-2 flex-1">
                            {pagedHistory.map((item) => {
                                const onLeave =
                                    item.status === "ON_LEAVE" ||
                                    item.status === "ON_EARNED_LEAVE";

                                return (
                                    <div
                                        key={item.date}
                                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--sp-b)] py-3.5 last:border-0"
                                    >
                                        <div>
                                            <b className="text-base font-medium">
                                                {formatDate(item.date)}
                                            </b>
                                            <small className="mt-1 block text-sm text-[var(--sp-mu)]">
                                                {onLeave
                                                    ? leaveName(item.leaveType)
                                                    : item.status === "HOLIDAY"
                                                      ? "Common holiday"
                                                      : `In ${formatTime(item.checkIn)} · Out ${formatTime(item.checkOut)}`}
                                            </small>
                                        </div>

                                        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                                            {item.leaveType && (
                                                <span className={`${ROW_TAG} ${isEarned(item.leaveType) ? tone.g.tag : tone.r.tag}`}>
                                                    {isEarned(item.leaveType) ? "Paid" : "Unpaid"}
                                                </span>
                                            )}
                                            {item.leaveType?.endsWith("_HALF") && (
                                                <span className={`${ROW_TAG} ${tone.y.tag}`}>
                                                    Half day
                                                </span>
                                            )}
                                            {item.leaveType && !onLeave && (
                                                <span className={`${ROW_TAG} ${PURPLE_TAG}`}>
                                                    {leaveName(item.leaveType)}
                                                </span>
                                            )}
                                            <span className={`${ROW_TAG} ${STATUS[item.status].tag}`}>
                                                {STATUS[item.status].label}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {totalPages > 1 && (
                            <nav
                                aria-label="Daily records pages"
                                className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--sp-b)] pt-3"
                            >
                                <button
                                    type="button"
                                    onClick={() => setPage(currentPage - 1)}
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
                                    onClick={() => setPage(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    className={`${btnGhost} !h-10 !px-4`}
                                >
                                    Next
                                </button>
                            </nav>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
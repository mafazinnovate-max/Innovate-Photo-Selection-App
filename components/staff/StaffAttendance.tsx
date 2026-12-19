
"use client";

import { useCallback, useEffect, useState } from "react";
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
    workReport: string | null;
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

type HistorySummary = {
    present: number;
    absent: number;
    halfDay: number;
    totalRecords: number;
};

type DailyHistoryItem = {
    date: string;
    status:
        | "PRESENT"
        | "ABSENT"
        | "HALF_DAY"
        | "ON_LEAVE"
        | "ON_EARNED_LEAVE"
        | "HOLIDAY";
    checkIn: string | null;
    checkOut: string | null;
    leaveType?: string;
};

function getTodayIST() {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getCurrentISTMonth() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((item) => item.type === "year")?.value;
    const month = parts.find((item) => item.type === "month")?.value;

    return `${year}-${month}`;
}

const LEAVE_NAMES: Record<string, string> = {
    CL: "Casual Leave (CL)",
    SL: "Sick Leave (SL)",
    EL: "Earned Leave (EL)",
    LWP: "Unpaid Leave (LWP)",
};

function leaveName(type?: string) {
    const base = (type ?? "").replace("_HALF", "");

    return base === "EL" ? "Earned Leave" : "Leave";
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

function formatMonth(value: string) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
    }).format(new Date(`${value}-01T00:00:00.000Z`));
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
        const leaveStart = new Date(leave.startDate).getTime();
        const leaveEnd = new Date(leave.endDate).getTime();

        const start = Math.max(leaveStart, monthStart);
        const end = Math.min(leaveEnd, monthEnd);

        for (
            let timestamp = start;
            timestamp <= end;
            timestamp += 86400000
        ) {
            const date = new Date(timestamp).toISOString().slice(0, 10);

            if (!items.has(date)) {
                items.set(date, {
                    date,
                    status:
                        leave.leaveType.replace("_HALF", "") === "EL"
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
        const existing = items.get(date);

        items.set(date, {
            date,
            status: record.status,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            leaveType: existing?.leaveType,
        });
    }

    return Array.from(items.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
    );
}

function statusLabel(status: DailyHistoryItem["status"]) {
    switch (status) {
        case "ON_LEAVE":
            return "Leave";
        case "ON_EARNED_LEAVE":
            return "Earned Leave";
        case "HOLIDAY":
            return "Holiday";
        case "HALF_DAY":
            return "Half day";
        case "PRESENT":
            return "Present";
        case "ABSENT":
            return "Absent";
    }
}

function statusTag(status: DailyHistoryItem["status"]) {
    switch (status) {
        case "PRESENT":
            return tone.g.tag;
        case "ABSENT":
            return tone.r.tag;
        case "HALF_DAY":
            return tone.y.tag;
        case "ON_LEAVE":
            return tone.bl.tag;
        case "ON_EARNED_LEAVE":
            return "bg-[rgba(190,150,255,.16)] text-purple-300";
        case "HOLIDAY":
            return "bg-[rgba(100,200,220,.16)] text-cyan-300";
    }
}

function calendarCell(status: DailyHistoryItem["status"] | undefined) {
    switch (status) {
        case "PRESENT":
            return "bg-[rgba(95,211,160,.16)] text-[var(--sp-g)]";
        case "ABSENT":
            return "bg-[rgba(255,138,128,.16)] text-[var(--sp-r)]";
        case "HALF_DAY":
            return "bg-[rgba(255,201,60,.16)] text-[var(--sp-y)]";
        case "ON_LEAVE":
            return "bg-[rgba(125,180,255,.16)] text-[var(--sp-bl)]";
        case "ON_EARNED_LEAVE":
            return "bg-[rgba(190,150,255,.16)] text-purple-300";
        case "HOLIDAY":
            return "bg-[rgba(100,200,220,.16)] text-cyan-300";
        default:
            return "bg-[var(--sp-s2)] text-[var(--sp-mu)]";
    }
}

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

    const [workReport, setWorkReport] = useState("");
    const [showWorkReportForm, setShowWorkReportForm] = useState(false);

    const [selectedMonth, setSelectedMonth] = useState(getCurrentISTMonth());
    const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);
    const [approvedLeaves, setApprovedLeaves] = useState<ApprovedLeave[]>([]);
    const [summary, setSummary] = useState<HistorySummary>({
        present: 0,
        absent: 0,
        halfDay: 0,
        totalRecords: 0,
    });
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyError, setHistoryError] = useState("");
    const [page, setPage] = useState(1);

    const now = useClock();

    async function loadAttendance() {
        setLoading(true);

        try {
            const response = await fetch("/api/staff/attendance", {
                method: "GET",
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load attendance.");
            }

            setAttendance(data.attendance ?? null);
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Unable to load attendance.",
                { toastId: "staff-attendance-load-error" },
            );
        } finally {
            setLoading(false);
        }
    }

    const loadHistory = useCallback(async () => {
        setHistoryLoading(true);
        setHistoryError("");

        try {
            const response = await fetch(
                `/api/staff/attendance/history?month=${selectedMonth}`,
                {
                    method: "GET",
                    cache: "no-store",
                },
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to load attendance history.",
                );
            }

            setHistoryRecords(data.records ?? []);
            setApprovedLeaves(data.approvedLeaves ?? []);
            setSummary(
                data.summary ?? {
                    present: 0,
                    absent: 0,
                    halfDay: 0,
                    totalRecords: 0,
                },
            );
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Unable to load attendance history.";

            setHistoryError(message);
            toast.error(message, { toastId: "staff-history-load-error" });
        } finally {
            setHistoryLoading(false);
        }
    }, [selectedMonth]);

    useEffect(() => {
        void loadAttendance();
    }, []);

    useEffect(() => {
        void loadHistory();
    }, [loadHistory]);

    async function submitAttendance(action: "check-in" | "check-out") {
        if (action === "check-out" && !workReport.trim()) {
            toast.error("Please enter your daily work report before checking out.");
            return;
        }

        setBusy(true);

        try {
            const response = await fetch("/api/staff/attendance", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(
                    action === "check-out"
                        ? { action, workReport: workReport.trim() }
                        : { action },
                ),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update attendance.");
            }

            setAttendance(data.attendance);

            if (action === "check-out") {
                setShowWorkReportForm(false);
                setWorkReport("");
            }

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

    const paidLeaveDays = new Set(
        dailyHistory
            .filter((item) => item.status === "ON_EARNED_LEAVE")
            .map((item) => item.date),
    ).size;

    const unpaidLeaveDays = new Set(
        dailyHistory
            .filter((item) => item.status === "ON_LEAVE")
            .map((item) => item.date),
    ).size;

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

    let heroStatus = "Not checked in yet";
    let heroStatusTone: string = "text-[var(--sp-mu)]";

    if (isBlockedByAdmin) {
        heroStatus = "Marked by admin. Contact your admin to change it.";
        heroStatusTone = "text-[var(--sp-y)]";
    } else if (attendance?.checkIn && attendance.checkOut) {
        heroStatus = "Day complete";
        heroStatusTone = "text-[var(--sp-g)]";
    } else if (attendance?.checkIn) {
        heroStatus = "Checked in · check-out pending";
        heroStatusTone = "text-[var(--sp-g)]";
    } else if (statusByDate.get(today) === "ON_LEAVE") {
        heroStatus = "You have approved leave today";
        heroStatusTone = "text-[var(--sp-bl)]";
    }

    const clockText = now
        ? new Intl.DateTimeFormat("en-IN", {
              timeZone: "Asia/Kolkata",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
          }).format(now)
        : "--:--";

    const dateText = now
        ? new Intl.DateTimeFormat("en-IN", {
              timeZone: "Asia/Kolkata",
              weekday: "short",
              day: "2-digit",
              month: "short",
          }).format(now)
        : "Today";

    return (
        <div className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
            {/* Hero: clock and check in / out */}
            <div
                className={`${card} col-span-2 justify-between gap-5 bg-gradient-to-br from-[var(--sp-s)] to-[#23211A] min-[900px]:col-span-4 min-[900px]:flex-row min-[900px]:items-center min-[900px]:p-7`}
            >
                <div>
                    <div className={label}>Today · {dateText}</div>

                    <div
                        className={`${display} mt-1.5 text-4xl font-bold min-[900px]:text-5xl`}
                    >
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
                            className={`${
                                attendance?.checkIn ? btnGhost : btnPrimary
                            } flex-1 min-[900px]:w-44 min-[900px]:flex-none`}
                        >
                            {busy && !attendance?.checkIn
                                ? "Please wait…"
                                : attendance?.checkIn
                                  ? "Checked in"
                                  : "Check in"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowWorkReportForm(true)}
                            disabled={!canCheckOut || showWorkReportForm}
                            className={`${
                                attendance?.checkIn && !attendance.checkOut
                                    ? btnPrimary
                                    : btnGhost
                            } flex-1 min-[900px]:w-44 min-[900px]:flex-none`}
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

            {/* Daily work report form */}
            {showWorkReportForm &&
                !attendance?.checkOut &&
                !isBlockedByAdmin && (
                    <div className={`${card} col-span-2 min-[900px]:col-span-4`}>
                        <div>
                            <h2 className={`${display} text-xl font-semibold`}>
                                Daily Work Report
                            </h2>

                            <p className="mt-1 text-sm text-[var(--sp-mu)]">
                                Describe the work you completed today. This
                                report will be visible to your admin.
                            </p>
                        </div>

                        <textarea
                            value={workReport}
                            onChange={(event) => setWorkReport(event.target.value)}
                            placeholder="Describe the work you completed today..."
                            rows={4}
                            maxLength={5000}
                            disabled={busy}
                            className={`${field} mt-3 min-h-[110px] w-full resize-y !py-3`}
                        />

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-[var(--sp-mu)]">
                                {workReport.length}/5000 characters
                            </span>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowWorkReportForm(false);
                                        setWorkReport("");
                                    }}
                                    disabled={busy}
                                    className={btnGhost}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void submitAttendance("check-out")}
                                    disabled={busy || !workReport.trim()}
                                    className={btnPrimary}
                                >
                                    {busy ? "Saving…" : "Submit & Check out"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            {/* Saved work report */}
            {attendance?.checkOut && attendance.workReport && (
                <div className={`${card} col-span-2 min-[900px]:col-span-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className={`${display} text-xl font-semibold`}>
                            Today's Work Report
                        </h2>

                        <span className={`${tagBase} ${tone.g.tag}`}>
                            Submitted
                        </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--sp-tx)]">
                        {attendance.workReport}
                    </p>
                </div>
            )}

            {/* Month totals */}
            <div className="col-span-2 grid grid-cols-2 gap-2.5 min-[900px]:col-span-4 min-[900px]:grid-cols-5 min-[900px]:gap-3">
                <StatCard tone="g" value={summary.present} className="min-h-[130px]">
                    Present
                </StatCard>

                <StatCard tone="r" value={summary.absent} className="min-h-[130px]">
                    Absent
                </StatCard>

                <StatCard tone="y" value={summary.halfDay} className="min-h-[130px]">
                    Half day
                </StatCard>

                <StatCard tone="g" value={paidLeaveDays} className="min-h-[130px]">
                    Paid Leave
                </StatCard>

                <StatCard tone="r" value={unpaidLeaveDays} className="min-h-[130px]">
                    Unpaid Leave
                </StatCard>
            </div>

            {/* Calendar */}
            <div className={`${card} col-span-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className={`${display} text-xl font-semibold`}>
                        Calendar
                    </h2>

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
                            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                                (weekday) => (
                                    <div key={weekday}>{weekday}</div>
                                ),
                            )}
                        </div>

                        <div className="mt-2 grid auto-rows-[40px] grid-cols-7 gap-1.5 min-[900px]:auto-rows-[52px]">
                            {Array.from({ length: leadingBlanks }).map((_, i) => (
                                <div key={`blank-${i}`} />
                            ))}

                            {Array.from({ length: daysInMonth }).map((_, i) => {
                                const day = i + 1;
                                const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                                const status = statusByDate.get(iso);
                                const isToday = iso === today;
                                const isFuture = iso > today;

                                return (
                                    <div
                                        key={iso}
                                        title={status ? statusLabel(status) : undefined}
                                        className={`flex items-center justify-center rounded-[10px] text-sm font-medium ${calendarCell(status)} ${
                                            isToday
                                                ? "outline outline-2 -outline-offset-2 outline-[var(--sp-y)]"
                                                : ""
                                        } ${isFuture ? "opacity-40" : ""}`}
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

                    {dailyHistory.length > 0 && (
                        <span className="text-sm text-[var(--sp-mu)]">
                            {pageStart + 1}–{pageStart + pagedHistory.length} of{" "}
                            {dailyHistory.length}
                        </span>
                    )}
                </div>

                {historyLoading ? (
                    <p className="mt-4 text-sm text-[var(--sp-mu)]">Loading…</p>
                ) : dailyHistory.length === 0 ? (
                    <p className="mt-4 text-sm text-[var(--sp-mu)]">
                        No attendance or approved leave for this month yet.
                    </p>
                ) : (
                    <>
                        <div className="mt-2 flex-1">
                            {pagedHistory.map((item) => (
                                <div
                                    key={item.date}
                                    className="flex items-center justify-between gap-3 border-b border-[var(--sp-b)] py-3.5 last:border-0"
                                >
                                    <div>
                                        <b className="text-base font-medium">
                                            {formatDate(item.date)}
                                        </b>

                                        <small className="mt-1 block text-sm text-[var(--sp-mu)]">
                                            {item.status === "ON_LEAVE" ||
                                            item.status === "ON_EARNED_LEAVE"
                                                ? leaveName(item.leaveType)
                                                : item.status === "HOLIDAY"
                                                  ? "Common holiday"
                                                  : `In ${formatTime(item.checkIn)} · Out ${formatTime(item.checkOut)}`}
                                        </small>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-end gap-2">
                                        {item.leaveType && (
                                            <span
                                                className={`${tagBase} ${
                                                    item.leaveType.replace("_HALF", "") === "EL"
                                                        ? tone.g.tag
                                                        : tone.r.tag
                                                } !px-3.5 !py-1.5 !text-[13px]`}
                                            >
                                                {item.leaveType.replace("_HALF", "") === "EL"
                                                    ? "Paid"
                                                    : "Unpaid"}
                                            </span>
                                        )}

                                        {item.leaveType?.endsWith("_HALF") && (
                                            <span
                                                className={`${tagBase} ${tone.y.tag} !px-3.5 !py-1.5 !text-[13px]`}
                                            >
                                                Half day
                                            </span>
                                        )}

                                        {item.leaveType &&
                                            item.status !== "ON_LEAVE" &&
                                            item.status !== "ON_EARNED_LEAVE" && (
                                                <span
                                                    className={`${tagBase} bg-[rgba(190,150,255,.16)] text-purple-300 !px-3.5 !py-1.5 !text-[13px]`}
                                                >
                                                    {leaveName(item.leaveType)}
                                                </span>
                                            )}

                                        <span
                                            className={`${tagBase} ${statusTag(item.status)} !px-3.5 !py-1.5 !text-[13px]`}
                                        >
                                            {statusLabel(item.status)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {totalPages > 1 && (
                            <nav
                                aria-label="Daily records pages"
                                className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--sp-b)] pt-3"
                            >
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPage(Math.max(1, currentPage - 1))
                                    }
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
                                        setPage(
                                            Math.min(totalPages, currentPage + 1),
                                        )
                                    }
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

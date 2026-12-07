
"use client";

import { useCallback, useEffect, useState } from "react";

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
    status: "PRESENT" | "ABSENT" | "HALF_DAY";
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
    status: "PRESENT" | "ABSENT" | "HALF_DAY" | "ON_LEAVE";
    checkIn: string | null;
    checkOut: string | null;
    leaveType?: string;
};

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
        day: "2-digit",
        month: "short",
        year: "numeric",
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
                    status: "ON_LEAVE",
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
        b.date.localeCompare(a.date),
    );
}

function statusLabel(status: DailyHistoryItem["status"]) {
    if (status === "ON_LEAVE") return "On Leave";
    if (status === "HALF_DAY") return "Half Day";

    return status.charAt(0) + status.slice(1).toLowerCase();
}

function statusStyle(status: DailyHistoryItem["status"]) {
    switch (status) {
        case "PRESENT":
            return "bg-emerald-500/10 text-emerald-300";

        case "ABSENT":
            return "bg-red-500/10 text-red-300";

        case "HALF_DAY":
            return "bg-amber-500/10 text-amber-300";

        case "ON_LEAVE":
            return "bg-blue-500/10 text-blue-300";
    }
}

export default function StaffAttendance() {
    const [attendance, setAttendance] = useState<Attendance | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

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

    async function loadAttendance() {
        setLoading(true);
        setError("");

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
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load attendance.",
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
            setHistoryError(
                err instanceof Error
                    ? err.message
                    : "Unable to load attendance history.",
            );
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
        setBusy(true);
        setError("");

        try {
            const response = await fetch("/api/staff/attendance", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ action }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update attendance.");
            }

            setAttendance(data.attendance);
            void loadHistory();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update attendance.",
            );
        } finally {
            setBusy(false);
        }
    }

    const isBlockedByAdmin =
        attendance?.status === "ABSENT" ||
        attendance?.status === "HALF_DAY";

    const dailyHistory = getDailyHistory(
        historyRecords,
        approvedLeaves,
        selectedMonth,
    );

    const approvedLeaveDays = new Set(
        dailyHistory
            .filter((item) => item.status === "ON_LEAVE")
            .map((item) => item.date),
    ).size;

    return (
        <>
            <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-medium">Today’s Attendance</h2>

                    <button
                        type="button"
                        onClick={() => void loadAttendance()}
                        disabled={loading || busy}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 disabled:opacity-50"
                    >
                        Refresh
                    </button>
                </div>

                {loading ? (
                    <p className="mt-4 text-sm text-slate-400">
                        Loading attendance…
                    </p>
                ) : (
                    <>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Check-in
                                </p>
                                <p className="mt-1 text-lg font-medium">
                                    {formatTime(attendance?.checkIn ?? null)}
                                </p>
                            </div>

                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Check-out
                                </p>
                                <p className="mt-1 text-lg font-medium">
                                    {formatTime(attendance?.checkOut ?? null)}
                                </p>
                            </div>
                        </div>

                        {attendance && (
                            <p className="mt-4 text-sm text-slate-400">
                                Attendance status:{" "}
                                {attendance.status.replace("_", " ")}
                            </p>
                        )}

                        {isBlockedByAdmin ? (
                            <p className="mt-4 text-sm text-amber-300">
                                Admin has already marked your attendance.
                                Please contact your admin.
                            </p>
                        ) : (
                            <div className="mt-5 flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        void submitAttendance("check-in")
                                    }
                                    disabled={
                                        busy ||
                                        loading ||
                                        Boolean(attendance?.checkIn)
                                    }
                                    className="rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {busy && !attendance?.checkIn
                                        ? "Please wait…"
                                        : attendance?.checkIn
                                          ? "Checked in"
                                          : "Check in"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        void submitAttendance("check-out")
                                    }
                                    disabled={
                                        busy ||
                                        loading ||
                                        !attendance?.checkIn ||
                                        Boolean(attendance?.checkOut)
                                    }
                                    className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {attendance?.checkOut
                                        ? "Checked out"
                                        : "Check out"}
                                </button>
                            </div>
                        )}
                    </>
                )}

                {error && (
                    <p role="alert" className="mt-4 text-sm text-red-300">
                        {error}
                    </p>
                )}
            </section>

            <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-medium">
                            Monthly Attendance History
                        </h2>
                        <p className="mt-1 text-sm text-slate-400">
                            {formatMonth(selectedMonth)}
                        </p>
                    </div>

                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(event) =>
                            setSelectedMonth(event.target.value)
                        }
                        max={getCurrentISTMonth()}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white [color-scheme:dark]"
                    />
                </div>

                {historyLoading ? (
                    <p className="mt-6 text-sm text-slate-400">
                        Loading monthly history…
                    </p>
                ) : historyError ? (
                    <p role="alert" className="mt-6 text-sm text-red-300">
                        {historyError}
                    </p>
                ) : (
                    <>
                        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Present
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-emerald-300">
                                    {summary.present}
                                </p>
                            </div>

                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Absent
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-red-300">
                                    {summary.absent}
                                </p>
                            </div>

                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Half Day
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-amber-300">
                                    {summary.halfDay}
                                </p>
                            </div>

                            <div className="rounded-lg bg-slate-800/70 p-4">
                                <p className="text-sm text-slate-400">
                                    Approved Leave
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-blue-300">
                                    {approvedLeaveDays}
                                </p>
                            </div>
                        </div>

                        <div className="mt-7">
                            <h3 className="text-base font-medium">
                                Daily Records
                            </h3>

                            {dailyHistory.length === 0 ? (
                                <p className="mt-4 rounded-lg bg-slate-800/50 p-5 text-center text-sm text-slate-400">
                                    No attendance or approved leave records
                                    found for this month.
                                </p>
                            ) : (
                                <div className="mt-4 space-y-3">
                                    {dailyHistory.map((item) => (
                                        <div
                                            key={item.date}
                                            className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-slate-800/60 p-4"
                                        >
                                            <div>
                                                <p className="font-medium text-white">
                                                    {formatDate(item.date)}
                                                </p>

                                              {item.status === "ON_LEAVE" ? (
    <p className="mt-1 text-sm text-slate-400">
        {item.leaveType?.replace("_HALF", "")}
    </p>
) : (
    <p className="mt-1 text-sm text-slate-400">
        Check-in:{" "}
        {formatTime(item.checkIn)}
        {" · "}
        Check-out:{" "}
        {formatTime(item.checkOut)}
    </p>
)}
</div>

<div className="flex flex-wrap items-center gap-2">
    {item.leaveType?.endsWith("_HALF") && (
        <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle("HALF_DAY")}`}
        >
            Half Day
        </span>
    )}

    {item.status !== "ON_LEAVE" && (
        <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle(item.status)}`}
        >
            {statusLabel(item.status)}
        </span>
    )}

    {item.status === "ON_LEAVE" && (
        <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle(item.status)}`}
        >
            {statusLabel(item.status)}
        </span>
    )}
</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </section>
        </>
    );
}

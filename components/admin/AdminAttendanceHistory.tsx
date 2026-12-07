
"use client";

import { useEffect, useState } from "react";

type AttendanceRecord = {
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY";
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

function getCurrentISTMonth() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;

    return `${year}-${month}`;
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

function formatTime(value: string | null) {
    if (!value) return "—";

    return new Date(value).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
    });
}

const statusStyles = {
    PRESENT: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    ABSENT: "bg-red-500/15 text-red-400 border-red-500/20",
    HALF_DAY: "bg-amber-500/15 text-amber-400 border-amber-500/20",
};

const statusLabels = {
    PRESENT: "Present",
    ABSENT: "Absent",
    HALF_DAY: "Half Day",
};

export default function AdminAttendanceHistory() {
    const [selectedMonth, setSelectedMonth] = useState(getCurrentISTMonth);
    const [staff, setStaff] = useState<StaffHistory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadHistory() {
            setLoading(true);
            setError("");

            try {
                const response = await fetch(
                    `/api/admin/attendance?month=${selectedMonth}`,
                    { signal: controller.signal },
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.error || "Could not load attendance history.",
                    );
                }

                const data = result as HistoryResponse;
                setStaff(data.staff);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "Could not load attendance history.",
                );
                setStaff([]);
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadHistory();

        return () => controller.abort();
    }, [selectedMonth]);

    const totalRecords = staff.reduce(
        (total, member) => total + member.attendanceRecords.length,
        0,
    );

    return (
        <section className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                    <h2 className="text-xl font-bold text-white">
                        Past Attendance History
                    </h2>
                    <p className="mt-1 text-sm text-zinc-400">
                        View staff attendance records month-wise.
                    </p>
                </div>

                <div className="w-full sm:w-auto">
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
                        max={getCurrentISTMonth()}
                        onChange={(event) =>
                            setSelectedMonth(event.target.value)
                        }
                        className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 sm:w-56"
                    />
                </div>
            </div>

            {loading ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 py-16 text-center text-sm text-zinc-400">
                    Loading attendance history...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-5 text-sm text-red-400">
                    {error}
                </div>
            ) : staff.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 py-16 text-center">
                    <p className="font-medium text-zinc-300">
                        No staff members found.
                    </p>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-zinc-400">
                            {staff.length} staff members
                        </p>
                        <p className="text-sm text-zinc-400">
                            {totalRecords} attendance records
                        </p>
                    </div>

                    <div className="space-y-4">
                        {staff.map((member) => (
                            <div
                                key={member.id}
                                className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-4 sm:px-6">
                                    <div>
                                        <h3 className="font-semibold text-white">
                                            {member.fullName}
                                        </h3>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            {member.employeeId}
                                            {member.designation
                                                ? ` · ${member.designation}`
                                                : ""}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {!member.isActive && (
                                            <span className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400">
                                                Inactive
                                            </span>
                                        )}
                                        <span className="text-xs text-zinc-400">
                                            {member.attendanceRecords.length} records
                                        </span>
                                    </div>
                                </div>

                                {member.attendanceRecords.length === 0 ? (
                                    <p className="px-4 py-6 text-center text-sm text-zinc-500">
                                        No attendance records for this month.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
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
                                                {member.attendanceRecords.map(
                                                    (record) => (
                                                        <tr key={record.date}>
                                                            <td className="whitespace-nowrap px-4 py-3 text-zinc-300 sm:px-6">
                                                                {formatDate(record.date)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span
                                                                    className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                                                        statusStyles[
                                                                            record.status
                                                                        ]
                                                                    }`}
                                                                >
                                                                    {
                                                                        statusLabels[
                                                                            record.status
                                                                        ]
                                                                    }
                                                                </span>
                                                            </td>
                                                            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                                                                {formatTime(record.checkIn)}
                                                            </td>
                                                            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                                                                {formatTime(record.checkOut)}
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}

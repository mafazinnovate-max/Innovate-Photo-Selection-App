"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import AdminLeaveRequests from "@/components/admin/AdminLeaveRequests";
import AdminAttendanceHistory from "@/components/admin/AdminAttendanceHistory";
import StaffPayrollAmounts from "@/components/admin/StaffPayrollAmounts";
import AdminStaffTasks from "@/components/admin/AdminStaffTasks";
import AdminPayslips from "@/components/admin/AdminPayslips";

interface AttendanceRecord {
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY";
    checkIn: string | null;
    checkOut: string | null;
    workReport: string | null;
}

type AttendanceStatus = AttendanceRecord["status"];

interface StaffAttendance {
    id: string;
    employeeId: string;
    fullName: string;
    designation: string;
    attendanceRecords: AttendanceRecord[];
}

interface CommonHolidays {
    weekdays: number[];
    dates: string[];
}

interface ApprovedLeave {
    staffId: string;
    startDate: string;
    endDate: string;
    leaveType: string;
    duration: "FULL_DAY" | "HALF_DAY";
}

interface AttendanceTimes {
    checkIn: string | null;
    checkOut: string | null;
}

type ActiveTab = "attendance" | "history" | "leave" | "salary" | "tasks" | "payslips";

const PAGE_SIZE = 8;

const weekdayOptions = [
    { value: 0, label: "Sunday" },
    { value: 1, label: "Monday" },
    { value: 2, label: "Tuesday" },
    { value: 3, label: "Wednesday" },
    { value: 4, label: "Thursday" },
    { value: 5, label: "Friday" },
    { value: 6, label: "Saturday" },
];

const tabs: { id: ActiveTab; icon: string; label: string }[] = [
    { id: "attendance", icon: "▦", label: "Attendance" },
    { id: "history", icon: "◷", label: "Past History" },
    { id: "leave", icon: "▤", label: "Leave Requests" },
    { id: "salary", icon: "₹", label: "Salary" },
    { id: "tasks", icon: "✓", label: "Tasks" },
    { id: "payslips", icon: "▥", label: "Payslips" },
];

const statusLabels: Record<AttendanceStatus, string> = {
    PRESENT: "P",
    ABSENT: "A",
    HALF_DAY: "½",
};

const statusStyles: Record<AttendanceStatus, string> = {
    PRESENT: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    ABSENT: "bg-red-500/15 text-red-400 border-red-500/20",
    HALF_DAY: "bg-amber-500/15 text-amber-400 border-amber-500/20",
};

const legendItems: [string, string, string][] = [
    ["P", "Present", "bg-emerald-500/15 text-emerald-400"],
    ["A", "Absent", "bg-red-500/15 text-red-400"],
    ["PL", "Full day Paid Leave", "bg-sky-500/15 text-sky-300"],
    ["UL", "Full day Unpaid Leave", "bg-sky-500/15 text-sky-300"],
    ["½PL", "Half day Paid Leave", "bg-amber-500/15 text-amber-400"],
    ["½UL", "Half day Unpaid Leave", "bg-amber-500/15 text-amber-400"],
    ["½PL", "Half day Paid Leave + Present", "bg-emerald-500/15 text-emerald-400"],
    ["½UL", "Half day Unpaid Leave + Present", "bg-emerald-500/15 text-emerald-400"],
    ["H", "Holiday", "bg-sky-500/15 text-sky-300"],
    ["—", "Not marked", "bg-zinc-800 text-zinc-400"],
];

function formatTime(value: string | null) {
    if (!value) return null;

    return new Date(value).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
}

function getDateKey(year: number, month: number, day: number) {
    return [
        year,
        String(month + 1).padStart(2, "0"),
        String(day).padStart(2, "0"),
    ].join("-");
}

export default function AttendanceGrid({
    staff,
    year,
    month,
    daysInMonth,
    commonHolidays,
    approvedLeaves,
}: {
    staff: StaffAttendance[];
    year: number;
    month: number;
    daysInMonth: number;
    commonHolidays: CommonHolidays;
    approvedLeaves: ApprovedLeave[];
}) {



    const router = useRouter();
const pathname = usePathname();
const searchParams = useSearchParams();

const searchParamsString = searchParams.toString();

function getTabFromUrl(): ActiveTab {
    const params = new URLSearchParams(searchParamsString);
    const tab = params.get("tab");

    return tabs.some((item) => item.id === tab)
        ? (tab as ActiveTab)
        : "attendance";
}
    /* ------------------------------------------------------------------ */
    /* State                                                              */
    /* ------------------------------------------------------------------ */

    const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>(
        commonHolidays.weekdays,
    );

    const [holidayDates, setHolidayDates] = useState<string[]>(
        commonHolidays.dates,
    );

    const [newHolidayDate, setNewHolidayDate] = useState("");
    const [savingHolidays, setSavingHolidays] = useState(false);
    const [holidayMessage, setHolidayMessage] = useState("");

    const [activeTab, setActiveTab] = useState<ActiveTab>(getTabFromUrl);

    useEffect(() => {
    const params = new URLSearchParams(searchParamsString);
    const tab = params.get("tab");

    const nextTab: ActiveTab = tabs.some((item) => item.id === tab)
        ? (tab as ActiveTab)
        : "attendance";

    setActiveTab(nextTab);
}, [searchParamsString]);

function handleTabChange(tab: ActiveTab) {
    setActiveTab(tab);

    const params = new URLSearchParams(searchParamsString);
    params.set("tab", tab);

    router.push(`${pathname}?${params.toString()}`, {
        scroll: false,
    });
}

    const [searchTerm, setSearchTerm] = useState("");
    const [page, setPage] = useState(1);

    const [attendanceByKey, setAttendanceByKey] = useState<
        Record<string, AttendanceStatus>
    >(() =>
        Object.fromEntries(
            staff.flatMap((member) =>
                member.attendanceRecords.map((record) => [
                    `${member.id}:${record.date}`,
                    record.status,
                ]),
            ),
        ),
    );

    const [attendanceTimesByKey] = useState<Record<string, AttendanceTimes>>(
        () =>
            Object.fromEntries(
                staff.flatMap((member) =>
                    member.attendanceRecords.map((record) => [
                        `${member.id}:${record.date}`,
                        {
                            checkIn: record.checkIn,
                            checkOut: record.checkOut,
                        },
                    ]),
                ),
            ),
    );

    const [savingAttendanceKey, setSavingAttendanceKey] = useState<
        string | null
    >(null);
    const [attendanceMessage, setAttendanceMessage] = useState("");

    const [selectedWorkReport, setSelectedWorkReport] = useState<{
    staffName: string;
    employeeId: string;
    date: string;
    report: string;
} | null>(null);

    const sectionRef = useRef<HTMLDivElement>(null);

    /* ------------------------------------------------------------------ */
    /* Derived data                                                       */
    /* ------------------------------------------------------------------ */

    const approvedLeaveMap = new Map<string, "FULL_DAY" | "HALF_DAY">();
    const approvedLeaveTypeMap = new Map<string, string>();

    approvedLeaves.forEach((leave) => {
        const start = new Date(`${leave.startDate}T00:00:00Z`);
        const end = new Date(`${leave.endDate}T00:00:00Z`);

        for (
            const current = new Date(start);
            current <= end;
            current.setUTCDate(current.getUTCDate() + 1)
        ) {
            const dateKey = current.toISOString().slice(0, 10);

            approvedLeaveMap.set(`${leave.staffId}:${dateKey}`, leave.duration);
            approvedLeaveTypeMap.set(
                `${leave.staffId}:${dateKey}`,
                leave.leaveType,
            );
        }
    });

    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const monthLabel = new Date(year, month, 1).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
    });

    const filteredStaff = staff
        .filter((member) => {
            const search = searchTerm.trim().toLowerCase();

            if (!search) return true;

            return (
                member.fullName.toLowerCase().includes(search) ||
                member.employeeId.toLowerCase().includes(search) ||
                member.designation.toLowerCase().includes(search)
            );
        })
        .sort((a, b) =>
            a.employeeId.localeCompare(b.employeeId, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );

    const totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pagedStaff = filteredStaff.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );

    const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);

    // Today's summary: count unique staff members, not monthly records.
    const summary = {
        present: 0,
        absent: 0,
        halfDay: 0,
    };

    for (const member of staff) {
        const key = `${member.id}:${todayIST}`;
        const leaveDuration = approvedLeaveMap.get(key);
        const status = attendanceByKey[key];

        if (leaveDuration === "FULL_DAY" || status === "ABSENT") {
            summary.absent++;
        } else if (status === "PRESENT") {
            summary.present++;
        }

        if (leaveDuration === "HALF_DAY" || status === "HALF_DAY") {
            summary.halfDay++;
        }
    }

    /* ------------------------------------------------------------------ */
    /* Effects                                                            */
    /* ------------------------------------------------------------------ */

    // Scroll every horizontal scroller so that "today" is visible.
    useEffect(() => {
        sectionRef.current
            ?.querySelectorAll<HTMLElement>("[data-scroller]")
            .forEach((scroller) => {
                const today = scroller.querySelector<HTMLElement>("[data-today]");
                if (!today) return;

                const sticky = scroller.querySelector<HTMLElement>("[data-sticky]");

                scroller.scrollLeft +=
                    today.getBoundingClientRect().left -
                    scroller.getBoundingClientRect().left -
                    (sticky?.offsetWidth ?? 0);
            });
    }, [activeTab, currentPage, searchTerm, year, month]);

    /* ------------------------------------------------------------------ */
    /* Handlers                                                           */
    /* ------------------------------------------------------------------ */

    function toggleWeekday(day: number) {
        setSelectedWeekdays((current) =>
            current.includes(day)
                ? current.filter((item) => item !== day)
                : [...current, day].sort((a, b) => a - b),
        );

        setHolidayMessage("");
    }

    function addHolidayDate() {
        if (!newHolidayDate || holidayDates.includes(newHolidayDate)) {
            return;
        }

        setHolidayDates((current) => [...current, newHolidayDate].sort());

        setNewHolidayDate("");
        setHolidayMessage("");
    }

    function removeHolidayDate(date: string) {
        setHolidayDates((current) => current.filter((item) => item !== date));

        setHolidayMessage("");
    }

    async function saveHolidays() {
        setSavingHolidays(true);
        setHolidayMessage("");

        try {
            const response = await fetch("/api/admin/attendance/holidays", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    weekdays: selectedWeekdays,
                    dates: holidayDates,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Could not save holidays.");
            }

            setHolidayMessage("Holiday settings saved.");
            toast.success("Holiday settings saved.");
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Could not save holidays.";

            setHolidayMessage(message);
            toast.error(message);
        } finally {
            setSavingHolidays(false);
        }
    }

    async function toggleAttendance(memberId: string, date: string) {
        const key = `${memberId}:${date}`;

        if (
            savingAttendanceKey !== null ||
            date > todayIST ||
            approvedLeaveMap.has(key)
        ) {
            return;
        }

        const currentStatus = attendanceByKey[key];

        const nextStatus: AttendanceStatus =
            currentStatus === "PRESENT"
                ? "ABSENT"
                : currentStatus === "ABSENT"
                  ? "HALF_DAY"
                  : "PRESENT";

        setSavingAttendanceKey(key);
        setAttendanceMessage("");

        try {
            const response = await fetch("/api/admin/attendance", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    staffId: memberId,
                    date,
                    status: nextStatus,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Could not save attendance.");
            }

            setAttendanceByKey((current) => ({
                ...current,
                [key]: nextStatus,
            }));
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Could not save attendance.";

            setAttendanceMessage(message);
            toast.error(message);
        } finally {
            setSavingAttendanceKey(null);
        }
    }

    /* ------------------------------------------------------------------ */
    /* Per-day display logic                                              */
    /* ------------------------------------------------------------------ */

    function getDayInfo(member: StaffAttendance, day: number) {
        const date = getDateKey(year, month, day);
        const key = `${member.id}:${date}`;

        const workReport =
    member.attendanceRecords
        .find((record) => record.date === date)
        ?.workReport?.trim() || null;

        const status = attendanceByKey[key];
        const times = attendanceTimesByKey[key];

        const approvedLeaveDuration = approvedLeaveMap.get(key);
        const approvedLeaveType = approvedLeaveTypeMap.get(key);
        const isPaidLeave = approvedLeaveType?.replace("_HALF", "") === "EL";
        const isApprovedLeave = approvedLeaveDuration !== undefined;
        const isHalfDayLeave = approvedLeaveDuration === "HALF_DAY";
        const isHalfDayPresent = isHalfDayLeave && status === "PRESENT";

        const isFutureDate = date > todayIST;
        const isToday = date === todayIST;

        const isHoliday =
            selectedWeekdays.includes(new Date(year, month, day).getDay()) ||
            holidayDates.includes(date);

        // Automatically consider completed working days without
        // an attendance record as ABSENT.
        const isAutoAbsent =
            date < todayIST && !status && !isHoliday && !isApprovedLeave;

        const isDisabled =
            savingAttendanceKey !== null || isFutureDate || isApprovedLeave;

        const displayLabel = isApprovedLeave
            ? isHalfDayLeave
                ? isPaidLeave
                    ? "½PL"
                    : "½UL"
                : isPaidLeave
                  ? "PL"
                  : "UL"
            : status
              ? statusLabels[status]
              : isHoliday
                ? "H"
                : isAutoAbsent
                  ? "A"
                  : "—";

        const displayTitle = isApprovedLeave
            ? isHalfDayLeave
                ? isHalfDayPresent
                    ? `HALF DAY ${isPaidLeave ? "PAID" : "UNPAID"} LEAVE + PRESENT — Staff checked in`
                    : `HALF DAY ${isPaidLeave ? "PAID" : "UNPAID"} LEAVE — Approved leave`
                : `FULL DAY ${isPaidLeave ? "PAID" : "UNPAID"} LEAVE — Approved leave`
            : isFutureDate
              ? "Future date — Attendance editing disabled"
              : status
                ? `${status} — click to change`
                : isHoliday
                  ? "Holiday — click to mark attendance"
                  : isAutoAbsent
                    ? "ABSENT — No attendance recorded for completed working day"
                    : "Not marked — click to mark Present";

        const markerStyle = isApprovedLeave
            ? isHalfDayLeave
                ? isHalfDayPresent
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/20"
                    : "bg-amber-500/15 text-amber-400 border-amber-500/20"
                : "bg-sky-500/15 text-sky-300 border-sky-500/20"
            : status
              ? statusStyles[status]
              : isHoliday
                ? "bg-sky-500/10 text-sky-300 border-sky-500/10"
                : isAutoAbsent
                  ? statusStyles.ABSENT
                  : "bg-zinc-800/60 text-zinc-500 border-zinc-700/40";

        const showTimes =
            !isApprovedLeave &&
            (status === "PRESENT" || status === "HALF_DAY") &&
            (times?.checkIn || times?.checkOut);

        const checkInTime = formatTime(times?.checkIn ?? null);
        const checkOutTime = formatTime(times?.checkOut ?? null);

        return {
            date,
            key,
            status,
            isHoliday,
            isToday,
            isFutureDate,
            isDisabled,
            isApprovedLeave,
            isHalfDayLeave,
            isHalfDayPresent,
            displayLabel,
            displayTitle,
            markerStyle,
            showTimes,
            checkInTime,
            checkOutTime,
            workReport,
        };
    }

    // Rendered via a plain function call (not as a <Component />) so React
    // doesn't unmount/remount every marker button on each parent re-render.
   function renderAttendanceMarker(
    member: StaffAttendance,
    day: number,
    compact = false,
) {
    const info = getDayInfo(member, day);

    return (
        <div className="flex w-full flex-col items-center gap-1">
            <button
                type="button"
                onClick={() => toggleAttendance(member.id, info.date)}
                disabled={info.isDisabled}
                title={info.displayTitle}
                aria-label={`${member.fullName}, ${info.date}, ${info.displayTitle}`}
                className={`group flex w-full flex-col items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    compact
                        ? "min-h-[76px] gap-1 px-1 py-2"
                        : "min-h-[76px] gap-1 px-1.5 py-2"
                } ${
                    info.isToday
                        ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                        : info.isHoliday
                          ? "border-sky-500/10 bg-sky-500/[0.025]"
                          : "border-transparent hover:border-zinc-700 hover:bg-zinc-800/60"
                }`}
            >
                <span
                    className={`flex h-7 min-w-7 items-center justify-center rounded-lg border px-1.5 text-xs font-bold ${info.markerStyle}`}
                >
                    {info.displayLabel}
                </span>

                {info.showTimes ? (
                    <span className="flex flex-col items-center text-[9px] leading-3 text-zinc-400 sm:text-[10px]">
                        {info.checkInTime && (
                            <span className="whitespace-nowrap">
                                In {info.checkInTime}
                            </span>
                        )}
                        {info.checkOutTime ? (
                            <span className="whitespace-nowrap">
                                Out {info.checkOutTime}
                            </span>
                        ) : info.checkInTime ? (
                            <span className="whitespace-nowrap text-emerald-400">
                                In progress
                            </span>
                        ) : null}
                    </span>
                ) : (
                    <span className="text-[9px] text-zinc-600">—</span>
                )}
            </button>

            {info.workReport && (
                <button
                    type="button"
                    onClick={() =>
                        setSelectedWorkReport({
                            staffName: member.fullName,
                            employeeId: member.employeeId,
                            date: info.date,
                            report: info.workReport!,
                        })
                    }
                    className="whitespace-nowrap rounded-md px-1.5 py-1 text-[10px] font-semibold text-sky-400 transition hover:bg-sky-500/10 hover:text-sky-300"
                    title="View staff work report"
                >
                    View report
                </button>
            )}
        </div>
    );
}

    /* ------------------------------------------------------------------ */
    /* Render                                                             */
    /* ------------------------------------------------------------------ */

    return (
        <div className="min-w-0">
            {/*
              Section switcher for mobile and tablet.
              On desktop (lg and up) the nested Attendance menu in the
              sidebar is the navigation, so this row is hidden there.
              It sits outside the space-y section so that hiding it does
              not leave a stray gap above the page content.
            */}
            <nav
                aria-label="Attendance sections"
                className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
            >
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabChange(tab.id)}
                        aria-current={activeTab === tab.id ? "page" : undefined}
                        className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                            activeTab === tab.id
                                ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                                : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        }`}
                    >
                        <span aria-hidden="true">{tab.icon}</span>
                        {tab.label}
                    </button>
                ))}
            </nav>

        <section className="min-w-0 space-y-6">
            {activeTab === "leave" && <AdminLeaveRequests />}

            {activeTab === "history" && <AdminAttendanceHistory />}

            {activeTab === "salary" && <StaffPayrollAmounts />}

            {activeTab === "tasks" && <AdminStaffTasks />}

            {activeTab === "payslips" && <AdminPayslips />}

            {activeTab === "attendance" && (
                <>
                    {/* Page Heading */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-4">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-2xl text-emerald-400">
                                ▦
                            </div>

                            <div className="min-w-0">
                                <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                                    Employee Attendance
                                </h2>
                                <p className="mt-1 text-sm text-zinc-400">
                                    Manage and review your studio staff attendance.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 sm:min-w-64">
                            <span className="text-xl text-zinc-400">▦</span>
                            <div>
                                <p className="text-xs text-zinc-500">
                                    Selected month
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {monthLabel}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Today's Summary Cards */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 to-zinc-900/80 p-5 transition hover:border-emerald-500/40">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-zinc-200">
                                    Present Today
                                </p>
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-xl font-bold text-emerald-400">
                                    ✓
                                </span>
                            </div>
                            <p className="mt-3 text-4xl font-bold tabular-nums text-emerald-400">
                                {summary.present}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Staff marked present today
                            </p>
                        </div>

                        <div className="rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/[0.08] to-zinc-900/80 p-5 transition hover:border-red-500/35">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-zinc-200">
                                    Absent Today
                                </p>
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-500/15 text-xl font-bold text-red-400">
                                    !
                                </span>
                            </div>
                            <p className="mt-3 text-4xl font-bold tabular-nums text-red-400">
                                {summary.absent}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Includes approved full-day leave
                            </p>
                        </div>

                        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.08] to-zinc-900/80 p-5 transition hover:border-amber-500/35 sm:col-span-2 xl:col-span-1">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-zinc-200">
                                    Half Day Today
                                </p>
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/15 text-xl font-bold text-amber-400">
                                    ½
                                </span>
                            </div>
                            <p className="mt-3 text-4xl font-bold tabular-nums text-amber-400">
                                {summary.halfDay}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Half-day attendance and approved leave
                            </p>
                        </div>
                    </div>

                    {/* Common Holidays */}
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-6">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xl text-amber-400">★</span>
                                    <h3 className="text-base font-semibold text-white">
                                        Common Holidays
                                    </h3>
                                    <span className="rounded-full bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300">
                                        Studio settings
                                    </span>
                                </div>

                                <p className="mt-1 text-sm text-zinc-400">
                                    Choose recurring weekly holidays and specific dates.
                                    Sundays are not holidays unless selected.
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                            {weekdayOptions.map((weekday) => (
                                <label
                                    key={weekday.value}
                                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-3 text-sm text-zinc-300 transition hover:border-emerald-500/30 hover:text-white"
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedWeekdays.includes(weekday.value)}
                                        onChange={() => toggleWeekday(weekday.value)}
                                        className="h-4 w-4 accent-emerald-500"
                                    />
                                    {weekday.label}
                                </label>
                            ))}
                        </div>

                        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                            <label className="flex w-full flex-col gap-2 text-sm text-zinc-300 sm:max-w-xs">
                                Add a specific holiday date
                                <input
                                    type="date"
                                    value={newHolidayDate}
                                    onChange={(event) =>
                                        setNewHolidayDate(event.target.value)
                                    }
                                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white [color-scheme:dark] outline-none transition focus:border-emerald-500"
                                />
                            </label>

                            <button
                                type="button"
                                onClick={addHolidayDate}
                                disabled={
                                    !newHolidayDate ||
                                    holidayDates.includes(newHolidayDate)
                                }
                                className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Add date
                            </button>
                        </div>

                        {holidayDates.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                {holidayDates.map((date) => (
                                    <span
                                        key={date}
                                        className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-sm text-zinc-300"
                                    >
                                        {new Date(`${date}T00:00:00`).toLocaleDateString(
                                            "en-IN",
                                            {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                            },
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => removeHolidayDate(date)}
                                            aria-label={`Remove holiday ${date}`}
                                            className="text-zinc-400 transition hover:text-red-400"
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-zinc-800 pt-5">
                            <button
                                type="button"
                                onClick={saveHolidays}
                                disabled={savingHolidays}
                                className="w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                            >
                                {savingHolidays ? "Saving..." : "Save holidays"}
                            </button>

                            {holidayMessage && (
                                <p role="status" className="text-sm text-zinc-300">
                                    {holidayMessage}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Attendance Section */}
                    <div
                        ref={sectionRef}
                        className="min-w-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70"
                    >
                        <div className="space-y-4 border-b border-zinc-800 p-4 sm:p-6">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xl text-emerald-400">●</span>
                                        <h3 className="text-lg font-bold text-white">
                                            Monthly Attendance
                                        </h3>
                                    </div>
                                    <p className="mt-1 text-sm text-zinc-400">
                                        {monthLabel} · {staff.length} active staff
                                    </p>
                                </div>

                                <div className="relative w-full sm:max-w-sm">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                                        aria-hidden="true"
                                    >
                                        <circle cx="11" cy="11" r="7" />
                                        <path d="m20 20-4-4" />
                                    </svg>

                                    <input
                                        type="search"
                                        value={searchTerm}
                                        onChange={(event) => {
                                            setSearchTerm(event.target.value);
                                            setPage(1);
                                        }}
                                        placeholder="Search staff or employee ID..."
                                        className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-3 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-emerald-500"
                                    />
                                </div>
                            </div>

                            {/* Legend */}
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-zinc-400">
                                {legendItems.map(([mark, label, style]) => (
                                    <span key={label} className="flex items-center gap-2">
                                        <b
                                            className={`flex h-6 min-w-6 items-center justify-center rounded-lg px-1 ${style}`}
                                        >
                                            {mark}
                                        </b>
                                        {label}
                                    </span>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                                <span>
                                    Showing {pagedStaff.length} of {filteredStaff.length} staff
                                </span>
                                <span>
                                    {daysInMonth} days in {monthLabel}
                                </span>
                            </div>

                            {attendanceMessage && (
                                <p
                                    role="alert"
                                    className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                                >
                                    {attendanceMessage}
                                </p>
                            )}
                        </div>

                        {staff.length === 0 ? (
                            <div className="py-16 text-center">
                                <p className="font-medium text-zinc-300">
                                    No active staff found.
                                </p>
                                <p className="mt-1 text-sm text-zinc-500">
                                    Active staff members will appear here.
                                </p>
                            </div>
                        ) : filteredStaff.length === 0 ? (
                            <div className="py-16 text-center">
                                <p className="font-medium text-zinc-300">
                                    No matching staff found.
                                </p>
                                <p className="mt-1 text-sm text-zinc-500">
                                    Try another name or employee ID.
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Desktop Monthly Table */}
                                <div
                                    data-scroller
                                    className="hidden overflow-x-auto xl:block"
                                >
                                    <table className="w-full min-w-max border-collapse text-sm">
                                        <thead>
                                            <tr className="bg-zinc-950/80 text-zinc-400">
                                                <th
                                                    data-sticky
                                                    className="sticky left-0 z-20 min-w-56 border-b border-r border-zinc-800 bg-zinc-950 px-5 py-4 text-left font-semibold"
                                                >
                                                    Employee
                                                </th>

                                                {days.map((day) => {
                                                    const date = getDateKey(year, month, day);
                                                    const isHoliday =
                                                        selectedWeekdays.includes(
                                                            new Date(year, month, day).getDay(),
                                                        ) || holidayDates.includes(date);
                                                    const isToday = date === todayIST;

                                                    return (
                                                        <th
                                                            key={day}
                                                            data-today={isToday || undefined}
                                                            title={
                                                                isHoliday
                                                                    ? "Common holiday"
                                                                    : undefined
                                                            }
                                                            className={`min-w-[82px] border-b border-zinc-800 px-2 py-4 text-center ${
                                                                isToday
                                                                    ? "bg-emerald-950/40 text-emerald-300"
                                                                    : isHoliday
                                                                      ? "bg-sky-950/40 text-sky-300"
                                                                      : ""
                                                            }`}
                                                        >
                                                            <span className="block text-sm font-bold">
                                                                {day}
                                                            </span>
                                                            <span className="mt-1 block text-[10px] font-medium text-zinc-500">
                                                                {new Date(
                                                                    year,
                                                                    month,
                                                                    day,
                                                                ).toLocaleDateString("en-US", {
                                                                    weekday: "short",
                                                                })}
                                                            </span>
                                                            {isToday && (
                                                                <span className="mt-1 block text-[9px] font-bold uppercase tracking-wide text-emerald-400">
                                                                    Today
                                                                </span>
                                                            )}
                                                        </th>
                                                    );
                                                })}
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {pagedStaff.map((member) => (
                                                <tr
                                                    key={member.id}
                                                    className="transition hover:bg-white/[0.02]"
                                                >
                                                    <td className="sticky left-0 z-10 min-w-56 border-b border-r border-zinc-800 bg-zinc-950 px-5 py-4">
                                                        <p className="font-semibold text-zinc-100">
                                                            {member.fullName}
                                                        </p>
                                                        <p className="mt-1 text-xs text-zinc-500">
                                                            {member.employeeId}
                                                        </p>
                                                        <p className="mt-1 text-xs text-zinc-400">
                                                            {member.designation}
                                                        </p>
                                                    </td>

                                                    {days.map((day) => {
                                                        const info = getDayInfo(member, day);

                                                        return (
                                                            <td
                                                                key={info.date}
                                                                className={`border-b border-zinc-800 px-1 py-2 ${
                                                                    info.isToday
                                                                        ? "bg-emerald-950/10"
                                                                        : info.isHoliday
                                                                          ? "bg-sky-950/10"
                                                                          : ""
                                                                }`}
                                                            >
                                                                {renderAttendanceMarker(
                                                                    member,
                                                                    day,
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile and Tablet Staff Cards */}
                                <div className="divide-y divide-zinc-800 xl:hidden">
                                    {pagedStaff.map((member) => (
                                        <div key={member.id} className="p-4 sm:p-5">
                                            <div className="mb-4 flex min-w-0 items-center gap-3">
                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 text-sm font-bold text-emerald-400">
                                                    {member.fullName
                                                        .split(" ")
                                                        .map((part) => part[0])
                                                        .join("")
                                                        .slice(0, 2)
                                                        .toUpperCase()}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="truncate font-semibold text-white">
                                                        {member.fullName}
                                                    </p>
                                                    <p className="mt-1 truncate text-xs text-zinc-500">
                                                        {member.employeeId}
                                                    </p>
                                                    <p className="mt-1 truncate text-xs text-zinc-400">
                                                        {member.designation}
                                                    </p>
                                                </div>
                                            </div>

                                            <div
                                                data-scroller
                                                className="flex gap-1 overflow-x-auto pb-2"
                                            >
                                                {days.map((day) => {
                                                    const info = getDayInfo(member, day);

                                                    return (
                                                        <div
                                                            key={info.date}
                                                            data-today={info.isToday || undefined}
                                                            className={`w-20 shrink-0 rounded-xl border p-1 ${
                                                                info.isToday
                                                                    ? "border-emerald-500/30 bg-emerald-500/[0.05]"
                                                                    : info.isHoliday
                                                                      ? "border-sky-500/10 bg-sky-500/[0.025]"
                                                                      : "border-zinc-800/70 bg-zinc-950/40"
                                                            }`}
                                                        >
                                                            <div
                                                                className={`pb-1 text-center text-[10px] font-semibold ${
                                                                    info.isToday
                                                                        ? "text-emerald-400"
                                                                        : "text-zinc-500"
                                                                }`}
                                                            >
                                                                {day}
                                                            </div>

                                                            {renderAttendanceMarker(
                                                                member,
                                                                day,
                                                                true,
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between gap-3 border-t border-zinc-800 px-4 py-4 text-sm text-zinc-300 sm:px-6">
                                <button
                                    type="button"
                                    onClick={() => setPage(currentPage - 1)}
                                    disabled={currentPage === 1}
                                    className="rounded-xl border border-zinc-700 px-4 py-2 hover:bg-zinc-800 disabled:opacity-40"
                                >
                                    Previous
                                </button>
                                <span>
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPage(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    className="rounded-xl border border-zinc-700 px-4 py-2 hover:bg-zinc-800 disabled:opacity-40"
                                >
                                    Next
                                </button>
                            </div>
                        )}

                        <div className="border-t border-zinc-800 bg-zinc-950/40 px-4 py-4 sm:px-6">
                            <p className="text-xs leading-5 text-zinc-500">
                                Attendance can be edited only for today and past dates.
                                Approved leave dates cannot be manually changed here.
                            </p>
                        </div>
                    </div>
                </>
            )}

            {selectedWorkReport && (
    <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        onClick={() => setSelectedWorkReport(null)}
    >
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="work-report-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl sm:p-6"
        >
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h3
                        id="work-report-title"
                        className="text-lg font-bold text-white"
                    >
                        Daily Work Report
                    </h3>
                    <p className="mt-1 text-sm text-zinc-400">
                        {selectedWorkReport.staffName}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                        {selectedWorkReport.employeeId}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setSelectedWorkReport(null)}
                    aria-label="Close work report"
                    className="rounded-lg px-3 py-1 text-xl text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                >
                    ×
                </button>
            </div>

            <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                <p className="text-xs font-medium text-zinc-500">
                    Report date
                </p>
                <p className="mt-1 text-sm font-semibold text-emerald-400">
                    {new Date(
                        `${selectedWorkReport.date}T00:00:00`,
                    ).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                    })}
                </p>

                <div className="mt-4 border-t border-zinc-800 pt-4">
                    <p className="mb-2 text-xs font-medium text-zinc-500">
                        Work description
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-zinc-200">
                        {selectedWorkReport.report}
                    </p>
                </div>
            </div>

            <div className="mt-5 flex justify-end">
                <button
                    type="button"
                    onClick={() => setSelectedWorkReport(null)}
                    className="rounded-xl bg-zinc-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700"
                >
                    Close
                </button>
            </div>
        </div>
    </div>
)}
        </section>
        </div>
    );
}
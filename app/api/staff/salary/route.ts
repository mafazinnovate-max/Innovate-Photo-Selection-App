
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import {
    calculatePayroll,
    calculateAttendanceSummary,
} from "@/lib/payroll";

const DAY_MS = 86400000;

function getTodayIST() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function getCurrentMonthIST() {
    return getTodayIST().slice(0, 7);
}

function getMonthStart(month: string) {
    return new Date(`${month}-01T00:00:00.000Z`);
}

function getNextMonthStart(month: string) {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Date(Date.UTC(year, monthNumber, 1));
}

function dateString(date: Date) {
    return date.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth-token")?.value;

        if (!token) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const session = await verifyAuthToken(token);

        if (
            !session ||
            session.role !== "staff" ||
            !session.staffId ||
            !session.studioId
        ) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const { searchParams } = new URL(request.url);
        const month =
            searchParams.get("month") || getCurrentMonthIST();

        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
            return NextResponse.json(
                { error: "Invalid month." },
                { status: 400 },
            );
        }

        const currentMonth = getCurrentMonthIST();
        const todayIST = getTodayIST();

        if (month > currentMonth) {
            return NextResponse.json(
                { error: "Future months are not available." },
                { status: 400 },
            );
        }

        const monthStart = getMonthStart(month);
        const nextMonthStart = getNextMonthStart(month);
        const monthEnd = new Date(
            nextMonthStart.getTime() - DAY_MS,
        );

        const staff = await prisma.staff.findFirst({
            where: {
                id: session.staffId,
                studioId: session.studioId,
                isActive: true,
                studio: {
                    isActive: true,
                },
            },
            select: {
                id: true,
                joiningDate: true,
            },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Staff account not found." },
                { status: 404 },
            );
        }

        const joiningDateText = dateString(staff.joiningDate);
        const joiningMonth = joiningDateText.slice(0, 7);

        if (month < joiningMonth) {
            return NextResponse.json(
                {
                    error: "Salary is not available before your joining month.",
                },
                { status: 400 },
            );
        }

        const [
            salaryHistory,
            attendanceRecords,
            leaveRequests,
            studio,
        ] = await Promise.all([
            prisma.staffSalaryHistory.findFirst({
                where: {
                    staffId: staff.id,
                    effectiveFromMonth: {
                        lte: monthStart,
                    },
                },
                orderBy: {
                    effectiveFromMonth: "desc",
                },
                select: {
                    salary: true,
                    salaryType: true,
                },
            }),

            prisma.attendanceRecord.findMany({
                where: {
                    staffId: staff.id,
                    date: {
                        gte: monthStart,
                        lt: nextMonthStart,
                    },
                },
                select: {
                    date: true,
                    status: true,
                    checkIn: true,
                },
            }),

            prisma.leaveRequest.findMany({
                where: {
                    staffId: staff.id,
                    status: "APPROVED",
                    startDate: {
                        lt: nextMonthStart,
                    },
                    endDate: {
                        gte: monthStart,
                    },
                },
                select: {
                    leaveType: true,
                    startDate: true,
                    endDate: true,
                    status: true,
                },
            }),

            prisma.studio.findUnique({
                where: {
                    id: session.studioId,
                },
                select: {
                    commonHolidays: true,
                    isActive: true,
                },
            }),
        ]);

        if (!salaryHistory) {
            return NextResponse.json(
                {
                    error: "Salary history not found for this month.",
                },
                { status: 404 },
            );
        }

        if (!studio || !studio.isActive) {
            return NextResponse.json(
                { error: "Studio not found." },
                { status: 404 },
            );
        }

        const commonHolidays = studio.commonHolidays ?? [];

        const summaryAsOfDate =
            month === currentMonth
                ? todayIST
                : dateString(monthEnd);

        const payroll = calculatePayroll({
            salary: salaryHistory.salary?.toString() ?? null,
            salaryType: salaryHistory.salaryType,
            joiningDate: staff.joiningDate,
            attendanceRecords,
            leaveRequests,
            commonHolidays,
            month,
            today: todayIST,
        });

        const attendanceSummary = calculateAttendanceSummary({
            salary: salaryHistory.salary?.toString() ?? null,
            salaryType: salaryHistory.salaryType,
            joiningDate: staff.joiningDate,
            attendanceRecords,
            leaveRequests,
            commonHolidays,
            month,
            today: todayIST,
        });

        // Attendance counts: same rules as the existing staff dashboard.
        const attendedDates = new Set(
            attendanceRecords.map((record) =>
                dateString(record.date),
            ),
        );

        const approvedLeaveDates = new Set<string>();
        const paidHalfDayDates = new Set<string>();
        const unpaidHalfDayDates = new Set<string>();
        const paidLeaveDates = new Set<string>();
        const unpaidLeaveDates = new Set<string>();

        for (const leave of leaveRequests) {
            const start = Math.max(
                leave.startDate.getTime(),
                monthStart.getTime(),
            );

            const end = Math.min(
                leave.endDate.getTime(),
                monthEnd.getTime(),
            );

            const isPaidLeave =
                leave.leaveType.replace("_HALF", "") === "EL";

            const isHalfDay = leave.leaveType.endsWith("_HALF");

            for (let timestamp = start; timestamp <= end; timestamp += DAY_MS) {
                const date = dateString(new Date(timestamp));

                approvedLeaveDates.add(date);

                if (isHalfDay) {
                    if (isPaidLeave) {
                        paidHalfDayDates.add(date);
                        unpaidHalfDayDates.delete(date);
                    } else if (!paidHalfDayDates.has(date)) {
                        unpaidHalfDayDates.add(date);
                    }

                    continue;
                }

                if (attendedDates.has(date)) continue;

                if (isPaidLeave) {
                    paidLeaveDates.add(date);
                } else {
                    unpaidLeaveDates.add(date);
                }
            }
        }

        // Attendance half-days without approved leave are unpaid.
        for (const record of attendanceRecords) {
            if (record.status !== "HALF_DAY") continue;

            const date = dateString(record.date);

            if (approvedLeaveDates.has(date)) continue;

            unpaidHalfDayDates.add(date);
        }

        // Common holiday settings.
        const holidayData =
            commonHolidays &&
            typeof commonHolidays === "object" &&
            !Array.isArray(commonHolidays)
                ? (commonHolidays as {
                      weekdays?: unknown;
                      dates?: unknown;
                  })
                : {};

        const holidayWeekdays = new Set(
            Array.isArray(holidayData.weekdays)
                ? holidayData.weekdays.filter(
                      (day): day is number =>
                          Number.isInteger(day) &&
                          day >= 0 &&
                          day <= 6,
                  )
                : [],
        );

        const holidayDates = new Set(
            Array.isArray(holidayData.dates)
                ? holidayData.dates.filter(
                      (date): date is string =>
                          typeof date === "string" &&
                          /^\d{4}-\d{2}-\d{2}$/.test(date),
                  )
                : [],
        );

        const recordsByDate = new Map(
            attendanceRecords.map((record) => [
                dateString(record.date),
                record,
            ]),
        );

        // Auto-absent calculation.
        let absentCount = 0;

        const [year, monthNumber] = month.split("-").map(Number);

        const daysInMonth = new Date(
            Date.UTC(year, monthNumber, 0),
        ).getUTCDate();

        for (let day = 1; day <= daysInMonth; day++) {
            const date =
                `${month}-${String(day).padStart(2, "0")}`;

            if (date > summaryAsOfDate) continue;
            if (date < joiningDateText) continue;

            const existingRecord = recordsByDate.get(date);

            if (existingRecord) {
                if (existingRecord.status === "ABSENT") {
                    absentCount++;
                }

                continue;
            }

            if (approvedLeaveDates.has(date)) continue;

            const weekday = new Date(
                Date.UTC(year, monthNumber - 1, day),
            ).getUTCDay();

            const isHoliday =
                holidayWeekdays.has(weekday) ||
                holidayDates.has(date);

            if (isHoliday) continue;

            if (month === currentMonth && date === todayIST) {
                continue;
            }

            absentCount++;
        }

        const counts = {
            present: attendanceRecords.filter(
                (record) => record.status === "PRESENT",
            ).length,
            absent: absentCount,
            paidHalfDay: paidHalfDayDates.size,
            unpaidHalfDay: unpaidHalfDayDates.size,
            paidLeaveDays: paidLeaveDates.size,
            unpaidLeaveDays: unpaidLeaveDates.size,
        };

        const monthLabel = new Date(
            `${month}-01T00:00:00.000Z`,
        ).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });

        return NextResponse.json({
            month,
            salaryType: salaryHistory.salaryType,
            originalSalary:
                salaryHistory.salary?.toNumber() ?? null,
            finalSalary: payroll.finalSalary,
            counts,
            attendanceSummary,
            summaryAsOfDate,
            joiningDate: staff.joiningDate.toISOString(),
            monthLabel,
        });
    } catch (error) {
        console.error("Staff salary API error:", error);

        return NextResponse.json(
            { error: "Unable to load salary details." },
            { status: 500 },
        );
    }
}


import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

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

function readCommonHolidays(value: unknown): {
    weekdays: number[];
    dates: string[];
} {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { weekdays: [], dates: [] };
    }

    const data = value as {
        weekdays?: unknown;
        dates?: unknown;
    };

    const weekdays = Array.isArray(data.weekdays)
        ? data.weekdays.filter(
              (day): day is number =>
                  Number.isInteger(day) && day >= 0 && day <= 6,
          )
        : [];

    const dates = Array.isArray(data.dates)
        ? data.dates.filter(
              (date): date is string =>
                  typeof date === "string" &&
                  /^\d{4}-\d{2}-\d{2}$/.test(date),
          )
        : [];

    return {
        weekdays: [...new Set(weekdays)],
        dates: [...new Set(dates)],
    };
}

async function getStaffSession() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) return null;

    const session = await verifyAuthToken(token);

    if (
        !session ||
        session.role !== "staff" ||
        !session.staffId ||
        !session.studioId
    ) {
        return null;
    }

    return session;
}

export async function GET(request: Request) {
    const session = await getStaffSession();

    if (!session) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 },
        );
    }

    const staff = await prisma.staff.findFirst({
        where: {
            id: session.staffId,
            studioId: session.studioId,
            isActive: true,
            studio: { isActive: true },
        },
        select: {
    id: true,
    joiningDate: true,
},
    });

    if (!staff) {
        return NextResponse.json(
            { error: "Staff account is inactive" },
            { status: 403 },
        );
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? getCurrentISTMonth();

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return NextResponse.json(
            { error: "Invalid month. Use YYYY-MM format." },
            { status: 400 },
        );
    }

    const [year, monthNumber] = month.split("-").map(Number);

    const startDate = new Date(
        Date.UTC(year, monthNumber - 1, 1),
    );

    const endDate = new Date(
        Date.UTC(year, monthNumber, 1),
    );

    const [records, approvedLeaves, studio] = await Promise.all([
        prisma.attendanceRecord.findMany({
            where: {
                staffId: staff.id,
                date: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            select: {
                id: true,
                date: true,
                status: true,
                checkIn: true,
                checkOut: true,
            },
            orderBy: {
                date: "desc",
            },
        }),

        prisma.leaveRequest.findMany({
            where: {
                staffId: staff.id,
                status: "APPROVED",
                startDate: { lt: endDate },
                endDate: { gte: startDate },
            },
            select: {
                id: true,
                leaveType: true,
                startDate: true,
                endDate: true,
            },
            orderBy: {
                startDate: "desc",
            },
        }),

        prisma.studio.findUnique({
            where: {
                id: session.studioId,
            },
            select: {
                commonHolidays: true,
            },
        }),
    ]);

    const commonHolidays = readCommonHolidays(studio?.commonHolidays);

    const joiningDate = staff.joiningDate.toISOString().slice(0, 10);

    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const holidayWeekdays = new Set(commonHolidays.weekdays);
    const holidayDates = new Set(commonHolidays.dates);

    const recordsByDate = new Map(
        records.map((record) => {
            const date = record.date.toISOString().slice(0, 10);

            return [
                date,
                {
                    id: record.id,
                    date: record.date.toISOString(),
                    status: record.status,
                    checkIn: record.checkIn?.toISOString() ?? null,
                    checkOut: record.checkOut?.toISOString() ?? null,
                },
            ];
        }),
    );

    const approvedLeaveDates = new Set<string>();

    for (const leave of approvedLeaves) {
        const leaveStart = leave.startDate.toISOString().slice(0, 10);
        const leaveEnd = leave.endDate.toISOString().slice(0, 10);

        const start = leaveStart < month
            ? `${month}-01`
            : leaveStart;

        const lastDay = new Date(
            Date.UTC(year, monthNumber, 0),
        ).getUTCDate();

        const monthLastDate =
            `${month}-${String(lastDay).padStart(2, "0")}`;

        const end = leaveEnd > monthLastDate
            ? monthLastDate
            : leaveEnd;

        for (
            let timestamp = Date.parse(`${start}T00:00:00.000Z`);
            timestamp <= Date.parse(`${end}T00:00:00.000Z`);
            timestamp += 86400000
        ) {
            approvedLeaveDates.add(
                new Date(timestamp).toISOString().slice(0, 10),
            );
        }
    }


const historyRecords: Array<{
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY" | "HOLIDAY";
    checkIn: string | null;
    checkOut: string | null;
}> = Array.from(recordsByDate.values());

const daysInMonth = new Date(
    Date.UTC(year, monthNumber, 0),
).getUTCDate();

for (let day = 1; day <= daysInMonth; day++) {
    const date = `${month}-${String(day).padStart(2, "0")}`;

    // Future dates should not appear.
    if (date > todayIST) {
        continue;
    }

    // Dates before the employee joined should not appear.
if (date < joiningDate) {
    continue;
}

    // Preserve existing attendance.
    if (recordsByDate.has(date)) {
        continue;
    }

    // Approved leave takes priority.
    if (approvedLeaveDates.has(date)) {
        continue;
    }

    const weekday = new Date(
        Date.UTC(year, monthNumber - 1, day),
    ).getUTCDay();

    const isHoliday =
        holidayWeekdays.has(weekday) ||
        holidayDates.has(date);

    // Display configured holidays, including today.
    if (isHoliday) {
        historyRecords.push({
            id: `holiday-${date}`,
            date: `${date}T00:00:00.000Z`,
            status: "HOLIDAY",
            checkIn: null,
            checkOut: null,
        });
        continue;
    }

    // Today should not automatically become absent.
    if (date === todayIST) {
        continue;
    }

    // Completed working day without attendance or approved leave.
    historyRecords.push({
        id: `auto-absent-${date}`,
        date: `${date}T00:00:00.000Z`,
        status: "ABSENT",
        checkIn: null,
        checkOut: null,
    });
}


    const summary = {
        present: 0,
        absent: 0,
        halfDay: 0,
        totalRecords: historyRecords.length,
    };

    const halfDayDates = new Set<string>();

    for (const record of historyRecords) {
        const date = record.date.slice(0, 10);

        if (record.status === "PRESENT") {
            summary.present++;
        } else if (record.status === "ABSENT") {
            summary.absent++;
        } else if (record.status === "HALF_DAY") {
            halfDayDates.add(date);
        }
    }

    for (const leave of approvedLeaves) {
        if (!leave.leaveType.endsWith("_HALF")) continue;

        const leaveStart = leave.startDate.toISOString().slice(0, 10);
        const leaveEnd = leave.endDate.toISOString().slice(0, 10);

        const start = leaveStart < month
            ? `${month}-01`
            : leaveStart;

        const lastDay = new Date(
            Date.UTC(year, monthNumber, 0),
        ).getUTCDate();

        const monthLastDate =
            `${month}-${String(lastDay).padStart(2, "0")}`;

        const end = leaveEnd > monthLastDate
            ? monthLastDate
            : leaveEnd;

        for (
            let timestamp = Date.parse(`${start}T00:00:00.000Z`);
            timestamp <= Date.parse(`${end}T00:00:00.000Z`);
            timestamp += 86400000
        ) {
            halfDayDates.add(
                new Date(timestamp).toISOString().slice(0, 10),
            );
        }
    }

    summary.halfDay = halfDayDates.size;

    return NextResponse.json({
        month,
        summary,
        records: historyRecords,
        approvedLeaves,
    });
}

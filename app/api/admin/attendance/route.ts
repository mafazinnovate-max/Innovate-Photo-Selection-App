
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

const allowedStatuses = ["PRESENT", "ABSENT", "HALF_DAY"] as const;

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

export async function GET(request: Request) {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 },
        );
    }

    const session = await verifyAuthToken(token);

    if (!session || session.role !== "admin" || !session.studioId) {
        return NextResponse.json(
            { error: "Forbidden" },
            { status: 403 },
        );
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");

    if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return NextResponse.json(
            { error: "Invalid month. Expected YYYY-MM." },
            { status: 400 },
        );
    }

    const [year, monthNumber] = month.split("-").map(Number);

    const monthStart = new Date(
        Date.UTC(year, monthNumber - 1, 1),
    );

    const nextMonthStart = new Date(
        Date.UTC(year, monthNumber, 1),
    );

    const [staff, studio, approvedLeaves] = await Promise.all([
        prisma.staff.findMany({
            where: {
                studioId: session.studioId,
            },
            orderBy: {
                fullName: "asc",
            },
            select: {
                id: true,
                employeeId: true,
                fullName: true,
                designation: true,
                isActive: true,
                joiningDate: true,
                attendanceRecords: {
                    where: {
                        date: {
                            gte: monthStart,
                            lt: nextMonthStart,
                        },
                    },
                    orderBy: {
                        date: "asc",
                    },
                    select: {
                        date: true,
                        status: true,
                        checkIn: true,
                        checkOut: true,
                    },
                },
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

        prisma.leaveRequest.findMany({
            where: {
                status: "APPROVED",
                startDate: {
                    lt: nextMonthStart,
                },
                endDate: {
                    gte: monthStart,
                },
                staff: {
                    is: {
                        studioId: session.studioId,
                    },
                },
            },
            select: {
                staffId: true,
                leaveType: true,
                startDate: true,
                endDate: true,
            },
        }),
    ]);

    const commonHolidays = readCommonHolidays(studio?.commonHolidays);

    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const holidayWeekdays = new Set(commonHolidays.weekdays);
    const holidayDates = new Set(commonHolidays.dates);

   const approvedLeaveMap = new Map<
    string,
    { duration: "FULL_DAY" | "HALF_DAY"; leaveType: string }
>();

    for (const leave of approvedLeaves) {
        const start = Math.max(
            leave.startDate.getTime(),
            monthStart.getTime(),
        );

        const end = Math.min(
            leave.endDate.getTime(),
            nextMonthStart.getTime() - 24 * 60 * 60 * 1000,
        );

        for (
            let timestamp = start;
            timestamp <= end;
            timestamp += 24 * 60 * 60 * 1000
        ) {
            const date = new Date(timestamp).toISOString().slice(0, 10);

           approvedLeaveMap.set(`${leave.staffId}:${date}`, {
    duration: leave.leaveType.endsWith("_HALF")
        ? "HALF_DAY"
        : "FULL_DAY",
    leaveType: leave.leaveType,
});
        }
    }

    const serializedStaff = staff.map((member) => {
        const recordsByDate = new Map(
            member.attendanceRecords.map((record) => {
                const date = record.date.toISOString().slice(0, 10);

                return [
                    date,
                    {
                        date,
                        status: record.status,
                        checkIn: record.checkIn?.toISOString() ?? null,
                        checkOut: record.checkOut?.toISOString() ?? null,
                    },
                ];
            }),
        );

        const attendanceRecords = [];

        const daysInMonth = new Date(
            Date.UTC(year, monthNumber, 0),
        ).getUTCDate();

        for (let day = 1; day <= daysInMonth; day++) {
            const date = `${month}-${String(day).padStart(2, "0")}`;
const existingRecord = recordsByDate.get(date);

const approvedLeaveInfo = approvedLeaveMap.get(
    `${member.id}:${date}`,
);

// Dates before joining should not generate attendance or absence.
const joiningDate = member.joiningDate.toISOString().slice(0, 10);

if (date < joiningDate && !existingRecord) {
    continue;
}

const leaveDuration = approvedLeaveInfo?.duration;
const leaveType = approvedLeaveInfo?.leaveType ?? null;

// Approved leave takes priority over stored attendance.
if (leaveDuration === "FULL_DAY") {
    attendanceRecords.push({
        date,
        status: "LEAVE",
        leaveType,
        checkIn: null,
        checkOut: null,
    });
    continue;
}

if (leaveDuration === "HALF_DAY" && !existingRecord) {
    attendanceRecords.push({
        date,
        status: "HALF_DAY",
        leaveType,
        checkIn: null,
        checkOut: null,
    });
    continue;
}

// Preserve existing attendance records and half-day leave details.
if (existingRecord) {
    attendanceRecords.push({
        ...existingRecord,
        leaveType: leaveDuration === "HALF_DAY" ? leaveType : null,
    });
    continue;
}

     const weekday = new Date(
    Date.UTC(year, monthNumber - 1, day),
).getUTCDay();

const isHoliday =
    holidayWeekdays.has(weekday) || holidayDates.has(date);

// Future dates should not appear in attendance history.
if (date > todayIST) {
    continue;
}

// Display holidays only when the date arrives or has passed.
if (isHoliday) {
    attendanceRecords.push({
        date,
        status: "HOLIDAY",
        checkIn: null,
        checkOut: null,
    });
    continue;
}

// Today should not be automatically marked absent.
if (date >= todayIST) {
    continue;
}

           
             // Common holidays must not be marked absent.
              if (isHoliday) {
               continue;
               }  

            if (leaveDuration === "HALF_DAY") {
                attendanceRecords.push({
                    date,
                    status: "HALF_DAY",
                    checkIn: null,
                    checkOut: null,
                });
                continue;
            }

            // Completed working day without attendance or approved leave.
            attendanceRecords.push({
                date,
                status: "ABSENT",
                checkIn: null,
                checkOut: null,
            });
        }

        return {
            id: member.id,
            employeeId: member.employeeId,
            fullName: member.fullName,
            designation: member.designation,
            isActive: member.isActive,
            attendanceRecords: attendanceRecords.sort((a, b) =>
                a.date.localeCompare(b.date),
            ),
        };
    });

    return NextResponse.json({
        month,
        staff: serializedStaff,
    });
}

export async function POST(request: Request) {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 },
        );
    }

    const session = await verifyAuthToken(token);

    if (!session || session.role !== "admin" || !session.studioId) {
        return NextResponse.json(
            { error: "Forbidden" },
            { status: 403 },
        );
    }

    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid request body" },
            { status: 400 },
        );
    }

    if (!body || typeof body !== "object") {
        return NextResponse.json(
            { error: "Invalid request body" },
            { status: 400 },
        );
    }

    const { staffId, date, status } = body as {
        staffId?: unknown;
        date?: unknown;
        status?: unknown;
    };

    if (
        typeof staffId !== "string" ||
        !staffId.trim() ||
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        typeof status !== "string" ||
        !allowedStatuses.includes(status as (typeof allowedStatuses)[number])
    ) {
        return NextResponse.json(
            { error: "Invalid staff, date, or attendance status" },
            { status: 400 },
        );
    }

    const attendanceDate = new Date(`${date}T00:00:00.000Z`);

    if (
        Number.isNaN(attendanceDate.getTime()) ||
        attendanceDate.toISOString().slice(0, 10) !== date
    ) {
        return NextResponse.json(
            { error: "Invalid date" },
            { status: 400 },
        );
    }

    const staff = await prisma.staff.findFirst({
        where: {
            id: staffId,
            studioId: session.studioId,
            isActive: true,
        },
        select: {
            id: true,
        },
    });

    if (!staff) {
        return NextResponse.json(
            { error: "Staff member not found" },
            { status: 404 },
        );
    }

    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    if (date > todayIST) {
        return NextResponse.json(
            { error: "Future attendance dates cannot be modified." },
            { status: 403 },
        );
    }

    const approvedLeave = await prisma.leaveRequest.findFirst({
        where: {
            staffId: staff.id,
            status: "APPROVED",
            startDate: {
                lte: attendanceDate,
            },
            endDate: {
                gte: attendanceDate,
            },
        },
        select: {
            id: true,
        },
    });

    if (approvedLeave) {
        return NextResponse.json(
            { error: "Attendance cannot be modified on an approved leave date." },
            { status: 403 },
        );
    }

    const attendance = await prisma.attendanceRecord.upsert({
        where: {
            staffId_date: {
                staffId: staff.id,
                date: attendanceDate,
            },
        },
        create: {
            staffId: staff.id,
            date: attendanceDate,
            status: status as (typeof allowedStatuses)[number],
        },
        update: {
            status: status as (typeof allowedStatuses)[number],
        },
        select: {
            id: true,
            staffId: true,
            date: true,
            status: true,
        },
    });

    return NextResponse.json({ attendance });
}

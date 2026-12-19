
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import AttendanceGrid from "@/components/admin/AttendanceGrid";
import Link from "next/link";

export const dynamic = "force-dynamic";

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

export default async function AttendancePage() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return null;
    }

    const session = await verifyAuthToken(token);

    if (!session || session.role !== "admin" || !session.studioId) {
        return null;
    }

    // Use IST to determine the current calendar month.
    const istDate = new Date(
        new Date().toLocaleString("en-US", {
            timeZone: "Asia/Kolkata",
        }),
    );

    const year = istDate.getFullYear();
    const month = istDate.getMonth();

    const monthStart = new Date(Date.UTC(year, month, 1));
    const nextMonthStart = new Date(Date.UTC(year, month + 1, 1));
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const [staff, studio, approvedLeaves] = await Promise.all([
        prisma.staff.findMany({
            where: {
                studioId: session.studioId,
                isActive: true,
            },
            orderBy: {
                employeeId: "asc",
            },
            select: {
                id: true,
                employeeId: true,
                fullName: true,
                designation: true,
                attendanceRecords: {
                    where: {
                        date: {
                            gte: monthStart,
                            lt: nextMonthStart,
                        },
                    },
                    select: {
                        date: true,
                        status: true,
                        checkIn: true,
                        checkOut: true,
                        workReport: true,
                    },
                },
            },
        }),

        prisma.studio.findUnique({
            where: { id: session.studioId },
            select: { commonHolidays: true },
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
                        isActive: true,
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

    const serializedStaff = staff.map((member) => ({
        id: member.id,
        employeeId: member.employeeId,
        fullName: member.fullName,
        designation: member.designation,
        attendanceRecords: member.attendanceRecords.map((record) => ({
            date: record.date.toISOString().slice(0, 10),
            status: record.status,
            checkIn: record.checkIn?.toISOString() ?? null,
            checkOut: record.checkOut?.toISOString() ?? null,
            workReport: record.workReport,
        })),
    }));

    const serializedApprovedLeaves = approvedLeaves.map((leave) => ({
        staffId: leave.staffId,
        startDate: leave.startDate.toISOString().slice(0, 10),
        endDate: leave.endDate.toISOString().slice(0, 10),
        leaveType: leave.leaveType,
        duration: leave.leaveType.endsWith("_HALF")
            ? ("HALF_DAY" as const)
            : ("FULL_DAY" as const),
    }));

    const commonHolidays = readCommonHolidays(studio?.commonHolidays);

    return (
        <div className="min-w-0">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold">Attendance</h1>
                    <p className="mt-2 text-zinc-400">
                        Monthly attendance overview for your active staff.
                    </p>
                </div>

                <Link
                    href="/staff"
                    className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200"
                >
                    Staff Page
                </Link>
            </div>

            <AttendanceGrid
                staff={serializedStaff}
                year={year}
                month={month}
                daysInMonth={daysInMonth}
                commonHolidays={commonHolidays}
                approvedLeaves={serializedApprovedLeaves}
            />
        </div>
    );
}

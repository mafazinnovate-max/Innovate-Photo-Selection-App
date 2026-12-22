import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import {
    calculatePayroll,
    calculateAttendanceSummary,
} from "@/lib/payroll";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

import StaffShell from "@/components/staff/StaffShell";
import StaffAttendance from "@/components/staff/StaffAttendance";
import StaffLeaveManagement from "@/components/staff/StaffLeaveManagement";
import StaffSalary from "@/components/staff/StaffSalary";
import StaffPayslips from "@/components/staff/StaffPayslips"; // <-- ADDED (1 of 2)
import StaffProfile from "@/components/staff/StaffProfile";
import StaffTasks from "@/components/staff/StaffTasks";



const DAY_MS = 86400000;

function getCurrentMonthIST() {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;

    return `${year}-${month}`;
}

function getGreetingIST() {
    const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            hourCycle: "h23",
        }).format(new Date()),
    );

    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";

    return "Good evening";
}

// Prisma Decimal values can't be passed to client components, so convert them.
function toNumber(value: unknown): number | null {
    if (value === null || value === undefined) return null;

    const n = Number(value);

    return Number.isFinite(n) ? n : null;
}

export default async function StaffDashboardPage() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        redirect("/login");
    }

    const session = await verifyAuthToken(token);

    if (!session) {
        redirect("/login");
    }

    if (session.role !== "staff" || !session.staffId || !session.studioId) {
        redirect("/login");
    }

    const month = getCurrentMonthIST();

    const [year, monthNumber] = month.split("-").map(Number);

    const monthStart = new Date(Date.UTC(year, monthNumber - 1, 1));
    const nextMonthStart = new Date(Date.UTC(year, monthNumber, 1));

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
            fullName: true,
            employeeId: true,
            mustChangePassword: true,
            salary: true,
            salaryType: true,
            joiningDate: true,

            salaryHistory: {
    orderBy: {
        effectiveFromMonth: "desc",
    },
    select: {
        effectiveFromMonth: true,
        salary: true,
        salaryType: true,
    },
},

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
                },
            },

            leaveRequests: {
                where: {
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
            },
        },
    });

    if (!staff) {
        redirect("/login");
    }

    if (staff.mustChangePassword) {
        redirect("/staff/change-password");
    }

    const studio = await prisma.studio.findUnique({
        where: {
            id: session.studioId,
        },
    });

    // The logo is stored privately in R2, so sign a temporary URL for it
    // (same approach the client gallery pages use).
    let studioLogoUrl: string | null = studio?.logoUrl ?? null;

    const studioLogoKey = studio?.logoOptimizedKey || studio?.logoStorageKey;

    if (studioLogoKey) {
        try {
            studioLogoUrl = await getSignedUrl(
                r2,
                new GetObjectCommand({
                    Bucket: R2_BUCKET_NAME,
                    Key: studioLogoKey,
                }),
                { expiresIn: 3600 },
            );
        } catch (error) {
            console.error("Failed to generate studio logo URL:", error);
        }
    }

    const payroll = calculatePayroll({
        salary: staff.salary?.toString() ?? null,
        salaryType: staff.salaryType,
        joiningDate: staff.joiningDate,
        attendanceRecords: staff.attendanceRecords,
        leaveRequests: staff.leaveRequests,
        commonHolidays: studio?.commonHolidays ?? [],
        month,
    });

    const summaryAsOfDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
}).format(new Date());

const attendanceSummary = calculateAttendanceSummary({
    salary: staff.salary?.toString() ?? null,
    salaryType: staff.salaryType,
    joiningDate: staff.joiningDate,
    attendanceRecords: staff.attendanceRecords,
    leaveRequests: staff.leaveRequests,
    commonHolidays: studio?.commonHolidays ?? [],
    month,
    today: summaryAsOfDate,
});
// Attendance counts for the salary tab.
const counts = {
    present: staff.attendanceRecords.filter((r) => r.status === "PRESENT")
        .length,
    absent: (() => {
    const commonHolidays = studio?.commonHolidays;

    const holidayData =
        commonHolidays &&
        typeof commonHolidays === "object" &&
        !Array.isArray(commonHolidays)
            ? (commonHolidays as { weekdays?: unknown; dates?: unknown })
            : {};

    const holidayWeekdays = new Set(
        Array.isArray(holidayData.weekdays)
            ? holidayData.weekdays.filter(
                  (day): day is number =>
                      Number.isInteger(day) && day >= 0 && day <= 6,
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

    const joiningDate = staff.joiningDate.toISOString().slice(0, 10);

    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const recordsByDate = new Map(
        staff.attendanceRecords.map((record) => [
            record.date.toISOString().slice(0, 10),
            record,
        ]),
    );

    const approvedLeaveDates = new Set<string>();

    for (const leave of staff.leaveRequests) {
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
            timestamp += DAY_MS
        ) {
            approvedLeaveDates.add(
                new Date(timestamp).toISOString().slice(0, 10),
            );
        }
    }

    let absentCount = 0;

    const daysInMonth = new Date(
        Date.UTC(year, monthNumber, 0),
    ).getUTCDate();

    for (let day = 1; day <= daysInMonth; day++) {
        const date = `${month}-${String(day).padStart(2, "0")}`;

        if (date > todayIST) continue;
        if (date < joiningDate) continue;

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
        if (date === todayIST) continue;

        absentCount++;
    }

    return absentCount;
})(),
    paidHalfDay: 0,
    unpaidHalfDay: 0,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
};

const attendedDates = new Set(
    staff.attendanceRecords.map((r) => r.date.toISOString().slice(0, 10)),
);

const approvedLeaveDates = new Set<string>();
const paidHalfDayDates = new Set<string>();
const unpaidHalfDayDates = new Set<string>();
const paidLeaveDates = new Set<string>();
const unpaidLeaveDates = new Set<string>();

const monthEnd = nextMonthStart.getTime() - DAY_MS;

for (const leave of staff.leaveRequests) {
    const start = Math.max(leave.startDate.getTime(), monthStart.getTime());
    const end = Math.min(leave.endDate.getTime(), monthEnd);

    const isPaidLeave =
        leave.leaveType.replace("_HALF", "") === "EL";

    const isHalfDay = leave.leaveType.endsWith("_HALF");

    for (let t = start; t <= end; t += DAY_MS) {
        const date = new Date(t).toISOString().slice(0, 10);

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
for (const record of staff.attendanceRecords) {
    if (record.status !== "HALF_DAY") continue;

    const date = record.date.toISOString().slice(0, 10);

    if (approvedLeaveDates.has(date)) continue;

    unpaidHalfDayDates.add(date);
}

counts.paidHalfDay = paidHalfDayDates.size;
counts.unpaidHalfDay = unpaidHalfDayDates.size;
counts.paidLeaveDays = paidLeaveDates.size;
counts.unpaidLeaveDays = unpaidLeaveDates.size;

    const monthLabel = new Intl.DateTimeFormat("en-IN", {
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
    }).format(new Date(`${month}-01T00:00:00+05:30`));

    const firstName = staff.fullName.split(" ")[0];

    return (
        <StaffShell
            fullName={staff.fullName}
            employeeId={staff.employeeId}
            studioName={studio?.name ?? ""}
            studioLogoUrl={studioLogoUrl}
            logoZoom={toNumber(studio?.logoZoom)}
            logoPositionX={toNumber(studio?.logoPositionX)}
            logoPositionY={toNumber(studio?.logoPositionY)}
            greeting={`${getGreetingIST()}, ${firstName} Sir`}
            monthLabel={monthLabel}
            attendance={<StaffAttendance />}
            leave={<StaffLeaveManagement />}
            tasks={<StaffTasks />}
            salary={
                <StaffSalary
    salaryType={staff.salaryType === "MONTHLY" ? "MONTHLY" : "DAILY"}
    originalSalary={
        staff.salary !== null ? Number(staff.salary) : null
    }
    finalSalary={payroll.finalSalary}
    counts={counts}
    attendanceSummary={attendanceSummary}
    summaryAsOfDate={summaryAsOfDate}
        joiningDate={staff.joiningDate.toISOString().slice(0, 10)}
    monthLabel={monthLabel}

    salaryHistory={staff.salaryHistory.map((item) => ({
    effectiveFromMonth: item.effectiveFromMonth.toISOString(),
    salary: item.salary !== null ? Number(item.salary) : null,
    salaryType: item.salaryType,
}))}
/>
            }
            payslips={<StaffPayslips />} // <-- ADDED (2 of 2)
            profile={
                <StaffProfile
                    fullName={staff.fullName}
                    employeeId={staff.employeeId}
                    studioName={studio?.name ?? ""}
                    joiningDate={
                        staff.joiningDate
                            ? new Intl.DateTimeFormat("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  timeZone: "Asia/Kolkata",
                              }).format(staff.joiningDate)
                            : null
                    }
                    salaryType={staff.salaryType === "MONTHLY" ? "MONTHLY" : "DAILY"}
                />
            }
        />
    );
}
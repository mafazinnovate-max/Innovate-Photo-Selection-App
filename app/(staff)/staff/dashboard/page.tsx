import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import { calculatePayroll } from "@/lib/payroll";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

import StaffShell from "@/components/staff/StaffShell";
import StaffAttendance from "@/components/staff/StaffAttendance";
import StaffLeaveManagement from "@/components/staff/StaffLeaveManagement";
import StaffSalary from "@/components/staff/StaffSalary";
import StaffProfile from "@/components/staff/StaffProfile";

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

    // Attendance counts for the salary tab.
    const counts = {
        present: staff.attendanceRecords.filter((r) => r.status === "PRESENT")
            .length,
        absent: staff.attendanceRecords.filter((r) => r.status === "ABSENT")
            .length,
        halfDay: staff.attendanceRecords.filter((r) => r.status === "HALF_DAY")
            .length,
        leaveDays: 0,
    };

    // Approved leave days in this month, excluding days that have an attendance
    // record (same rule the attendance history uses).
    const attendedDates = new Set(
        staff.attendanceRecords.map((r) => r.date.toISOString().slice(0, 10)),
    );
    const leaveDates = new Set<string>();
    const monthEnd = nextMonthStart.getTime() - DAY_MS;

    for (const leave of staff.leaveRequests) {
        const start = Math.max(leave.startDate.getTime(), monthStart.getTime());
        const end = Math.min(leave.endDate.getTime(), monthEnd);

        for (let t = start; t <= end; t += DAY_MS) {
            const date = new Date(t).toISOString().slice(0, 10);

            if (!attendedDates.has(date)) {
                leaveDates.add(date);
            }
        }
    }

    counts.leaveDays = leaveDates.size;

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
            greeting={`${getGreetingIST()}, ${firstName}`}
            monthLabel={monthLabel}
            attendance={<StaffAttendance />}
            leave={<StaffLeaveManagement />}
            salary={
                <StaffSalary
                    salaryType={staff.salaryType === "MONTHLY" ? "MONTHLY" : "DAILY"}
                    originalSalary={
                        staff.salary !== null ? Number(staff.salary) : null
                    }
                    finalSalary={payroll.finalSalary}
                    counts={counts}
                />
            }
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
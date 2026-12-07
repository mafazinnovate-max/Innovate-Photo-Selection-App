
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import { calculatePayroll } from "@/lib/payroll";

import StaffAttendance from "@/components/staff/StaffAttendance";
import StaffLogout from "@/components/staff/StaffLogout";
import StaffLeaveManagement from "@/components/staff/StaffLeaveManagement";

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

function formatAmount(amount: number) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(amount);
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

    if (
        session.role !== "staff" ||
        !session.staffId ||
        !session.studioId
    ) {
        redirect("/login");
    }

    const month = getCurrentMonthIST();

    const [year, monthNumber] = month.split("-").map(Number);

    const monthStart = new Date(
        Date.UTC(year, monthNumber - 1, 1),
    );

    const nextMonthStart = new Date(
        Date.UTC(year, monthNumber, 1),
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
        select: {
            commonHolidays: true,
        },
    });

    const payroll = calculatePayroll({
        salary: staff.salary?.toString() ?? null,
        salaryType: staff.salaryType,
        joiningDate: staff.joiningDate,
        attendanceRecords: staff.attendanceRecords,
        leaveRequests: staff.leaveRequests,
        commonHolidays: studio?.commonHolidays ?? [],
        month,
    });

    return (
        <main className="min-h-screen bg-slate-950 px-4 py-8 text-white sm:px-8">
            <div className="mx-auto max-w-4xl">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-sm text-slate-400">
                            Staff Portal
                        </p>

                        <h1 className="mt-2 text-2xl font-semibold">
                            Welcome, {staff.fullName}
                        </h1>

                        <p className="mt-1 text-sm text-slate-400">
                            Employee ID: {staff.employeeId}
                        </p>
                    </div>

                    <StaffLogout />
                </div>

                <section className="mt-6 rounded-xl border border-slate-700 bg-slate-900 p-4">
                    <h2 className="text-lg font-semibold">
                        Salary Details
                    </h2>

                    <p className="mt-1 text-sm text-slate-400">
                        {new Intl.DateTimeFormat("en-IN", {
                            month: "long",
                            year: "numeric",
                            timeZone: "Asia/Kolkata",
                        }).format(new Date(`${month}-01T00:00:00+05:30`))}
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg bg-slate-800 p-4">
                            <p className="text-sm text-slate-400">
                                Salary Type
                            </p>
                            <p className="mt-2 font-semibold">
                                {staff.salaryType === "MONTHLY"
                                    ? "Monthly"
                                    : "Daily"}
                            </p>
                        </div>

                        <div className="rounded-lg bg-slate-800 p-4">
                            <p className="text-sm text-slate-400">
                                Original Salary
                            </p>
                            <p className="mt-2 font-semibold">
                                {staff.salary !== null
                                    ? formatAmount(Number(staff.salary))
                                    : "—"}
                            </p>
                        </div>

                        <div className="rounded-lg bg-slate-800 p-4">
                            <p className="text-sm text-slate-400">
                                Salary Amount
                            </p>
                            <p className="mt-2 font-semibold text-green-400">
                                {formatAmount(payroll.finalSalary)}
                            </p>
                        </div>
                    </div>
                </section>

                <StaffAttendance />
                <StaffLeaveManagement />
            </div>
        </main>
    );
}


import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import {
    calculatePayroll,
    calculateAttendanceSummary,
} from "@/lib/payroll";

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

        if (!session || session.role !== "admin" || !session.studioId) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const url = new URL(request.url);
        const month = url.searchParams.get("month");

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
            return NextResponse.json(
                { error: "A valid month in YYYY-MM format is required." },
                { status: 400 },
            );
        }

        const [year, monthNumber] = month.split("-").map(Number);

        if (monthNumber < 1 || monthNumber > 12) {
            return NextResponse.json(
                { error: "Invalid payroll month." },
                { status: 400 },
            );
        }

        const monthStart = new Date(
            Date.UTC(year, monthNumber - 1, 1),
        );

        const nextMonthStart = new Date(
            Date.UTC(year, monthNumber, 1),
        );

        const studio = await prisma.studio.findUnique({
            where: { id: session.studioId },
            select: {
                id: true,
                commonHolidays: true,
            },
        });

        if (!studio) {
            return NextResponse.json(
                { error: "Studio not found." },
                { status: 404 },
            );
        }

        // Intentionally include inactive staff in payroll.
        const staffMembers = await prisma.staff.findMany({
            where: {
                studioId: session.studioId,
            },
            select: {
                id: true,
                employeeId: true,
                fullName: true,
                designation: true,
                joiningDate: true,
                isActive: true,
                salary: true,
                salaryType: true,

                salaryHistory: {
    where: {
        effectiveFromMonth: {
            lte: monthStart,
        },
    },
    orderBy: {
        effectiveFromMonth: "desc",
    },
    take: 1,
    select: {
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
            orderBy: {
                fullName: "asc",
            },
        });

        const payroll = staffMembers.map((member) => {
    const applicableSalary = member.salaryHistory[0];

    const payrollSalary = applicableSalary?.salary ?? null;

   const payrollSalaryType =
    applicableSalary?.salaryType ?? member.salaryType;

    const payrollInput = {
        salary: payrollSalary?.toString() ?? null,
        salaryType: payrollSalaryType,
        joiningDate: member.joiningDate,
        attendanceRecords: member.attendanceRecords,
        leaveRequests: member.leaveRequests,
        commonHolidays: studio.commonHolidays,
        month,
    };

    const calculation = calculatePayroll(payrollInput);

    const attendanceSummary =
        payrollSalaryType === "MONTHLY"
            ? calculateAttendanceSummary(payrollInput)
            : null;

    return {
        staffId: member.id,
        employeeId: member.employeeId,
        fullName: member.fullName,
        designation: member.designation,
        isActive: member.isActive,
        salary: payrollSalary?.toString() ?? null,

        ...calculation,

        ...(attendanceSummary
            ? { attendanceSummary }
            : {}),
    };
});

        return NextResponse.json({
            month,
            payroll,
        });
    } catch (error) {
        console.error("Payroll preview error:", error);

        return NextResponse.json(
            { error: "Unable to calculate payroll." },
            { status: 500 },
        );
    }
}

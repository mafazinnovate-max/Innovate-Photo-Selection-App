
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

const allowedStatuses = ["PRESENT", "ABSENT", "HALF_DAY"] as const;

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

    const staff = await prisma.staff.findMany({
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
    });

    const serializedStaff = staff.map((member) => ({
        id: member.id,
        employeeId: member.employeeId,
        fullName: member.fullName,
        designation: member.designation,
        isActive: member.isActive,
        attendanceRecords: member.attendanceRecords.map((record) => ({
            date: record.date.toISOString().slice(0, 10),
            status: record.status,
            checkIn: record.checkIn?.toISOString() ?? null,
            checkOut: record.checkOut?.toISOString() ?? null,
        })),
    }));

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

    // Get today's date in Indian Standard Time.
    const todayIST = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    // Admin cannot mark or modify future attendance.
    if (date > todayIST) {
        return NextResponse.json(
            { error: "Future attendance dates cannot be modified." },
            { status: 403 },
        );
    }

    // Admin cannot modify attendance on approved leave dates.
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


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
        select: { id: true },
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

    const [records, approvedLeaves] = await Promise.all([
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
    ]);
const summary = {
    present: 0,
    absent: 0,
    halfDay: 0,
    totalRecords: records.length,
};

const halfDayDates = new Set<string>();

for (const record of records) {
    const date = record.date.toISOString().slice(0, 10);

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

    const date = leave.startDate.toISOString().slice(0, 10);
    halfDayDates.add(date);
}

summary.halfDay = halfDayDates.size;

    return NextResponse.json({
        month,
        summary,
        records,
        approvedLeaves,
    });
}

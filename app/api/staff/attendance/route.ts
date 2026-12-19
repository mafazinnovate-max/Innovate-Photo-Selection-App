
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

function getTodayIST() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const part = (type: string) =>
        parts.find((item) => item.type === type)?.value;

    return `${part("year")}-${part("month")}-${part("day")}`;
}

function toAttendanceDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`);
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

export async function GET() {
    const session = await getStaffSession();

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const today = toAttendanceDate(getTodayIST());

    const attendance = await prisma.attendanceRecord.findUnique({
        where: {
            staffId_date: {
                staffId: staff.id,
                date: today,
            },
        },
        select: {
            id: true,
            date: true,
            status: true,
            checkIn: true,
            checkOut: true,
            workReport: true,
        },
    });

    return NextResponse.json({ attendance });
}

export async function POST(request: Request) {
    const session = await getStaffSession();

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid request body" },
            { status: 400 },
        );
    }

    if (
        !body ||
        typeof body !== "object" ||
        !("action" in body) ||
        (body.action !== "check-in" && body.action !== "check-out")
    ) {
        return NextResponse.json(
            { error: "Action must be check-in or check-out" },
            { status: 400 },
        );
    }

    const action = body.action;

    let workReport: string | null = null;

    if (action === "check-out") {
        if (!("workReport" in body) || typeof body.workReport !== "string") {
            return NextResponse.json(
                { error: "Please enter your daily work report before checking out." },
                { status: 400 },
            );
        }

        workReport = body.workReport.trim();

        if (!workReport) {
            return NextResponse.json(
                { error: "Work report is required before checking out." },
                { status: 400 },
            );
        }
    }

    const today = toAttendanceDate(getTodayIST());
    const now = new Date();

    try {
        const attendance = await prisma.$transaction(async (tx) => {
            const existing = await tx.attendanceRecord.findUnique({
                where: {
                    staffId_date: {
                        staffId: staff.id,
                        date: today,
                    },
                },
                select: {
                    id: true,
                    status: true,
                    checkIn: true,
                    checkOut: true,
                },
            });

            // Prevent attendance actions only on approved full-day leave dates.
            const approvedLeaves = await tx.leaveRequest.findMany({
                where: {
                    staffId: staff.id,
                    status: "APPROVED",
                    startDate: {
                        lte: today,
                    },
                    endDate: {
                        gte: today,
                    },
                },
                select: {
                    leaveType: true,
                },
            });

            const hasApprovedFullDayLeave = approvedLeaves.some(
                (leave) => !leave.leaveType.endsWith("_HALF"),
            );

            if (hasApprovedFullDayLeave) {
                throw new Error("APPROVED_LEAVE");
            }

            if (action === "check-in") {
                if (
                    existing &&
                    (existing.status === "ABSENT" ||
                        existing.status === "HALF_DAY")
                ) {
                    throw new Error("ADMIN_MARKED_ATTENDANCE");
                }

                if (existing?.checkIn) {
                    throw new Error("ALREADY_CHECKED_IN");
                }

                if (existing) {
                    return tx.attendanceRecord.update({
                        where: { id: existing.id },
                        data: { checkIn: now },
                        select: {
                            id: true,
                            date: true,
                            status: true,
                            checkIn: true,
                            checkOut: true,
                            workReport: true,
                        },
                    });
                }

                return tx.attendanceRecord.create({
                    data: {
                        staffId: staff.id,
                        date: today,
                        status: "PRESENT",
                        checkIn: now,
                    },
                    select: {
                        id: true,
                        date: true,
                        status: true,
                        checkIn: true,
                        checkOut: true,
                        workReport: true,
                    },
                });
            }

            if (!existing || !existing.checkIn) {
                throw new Error("CHECK_IN_REQUIRED");
            }

            if (existing.status !== "PRESENT") {
                throw new Error("ADMIN_MARKED_ATTENDANCE");
            }

            if (existing.checkOut) {
                throw new Error("ALREADY_CHECKED_OUT");
            }

            return tx.attendanceRecord.update({
                where: { id: existing.id },
                data: {
                    checkOut: now,
                    workReport,
                },
                select: {
                    id: true,
                    date: true,
                    status: true,
                    checkIn: true,
                    checkOut: true,
                    workReport: true,
                },
            });
        });

        return NextResponse.json({ attendance });
    } catch (error) {
        if (error instanceof Error) {
            const messages: Record<string, { error: string; status: number }> = {
                APPROVED_LEAVE: {
                    error: "Your leave has been approved for today. Attendance actions are not allowed.",
                    status: 409,
                },
                ADMIN_MARKED_ATTENDANCE: {
                    error: "Admin has already marked your attendance. Please contact your admin.",
                    status: 409,
                },
                ALREADY_CHECKED_IN: {
                    error: "You have already checked in today.",
                    status: 409,
                },
                CHECK_IN_REQUIRED: {
                    error: "Please check in before checking out.",
                    status: 409,
                },
                ALREADY_CHECKED_OUT: {
                    error: "You have already checked out today.",
                    status: 409,
                },
            };

            const result = messages[error.message];

            if (result) {
                return NextResponse.json(
                    { error: result.error },
                    { status: result.status },
                );
            }
        }

        console.error("Staff attendance error:", error);

        return NextResponse.json(
            { error: "Unable to update attendance" },
            { status: 500 },
        );
    }
}

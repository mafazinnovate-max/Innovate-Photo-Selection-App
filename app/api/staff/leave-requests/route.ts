
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

const LEAVE_TYPES = ["CL", "SL", "EL", "LWP"] as const;
type LeaveType = (typeof LEAVE_TYPES)[number];
type LeaveDuration = "FULL_DAY" | "HALF_DAY";

function toLeaveDate(value: string) {
    return new Date(`${value}T00:00:00.000Z`);
}

function isValidDate(value: unknown): value is string {
    if (typeof value !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function decodeLeaveType(storedValue: string): {
    leaveType: string;
    duration: LeaveDuration;
} {
    if (storedValue.endsWith("_HALF")) {
        return {
            leaveType: storedValue.slice(0, -5),
            duration: "HALF_DAY",
        };
    }

    return {
        leaveType: storedValue,
        duration: "FULL_DAY",
    };
}

function formatLeaveRequest<T extends { leaveType: string }>(leaveRequest: T) {
    return {
        ...leaveRequest,
        ...decodeLeaveType(leaveRequest.leaveType),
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

async function getActiveStaff(
    session: NonNullable<Awaited<ReturnType<typeof getStaffSession>>>
) {
    return prisma.staff.findFirst({
        where: {
            id: session.staffId,
            studioId: session.studioId,
            isActive: true,
            studio: {
                isActive: true,
            },
        },
        select: {
            id: true,
        },
    });
}

export async function GET() {
    const session = await getStaffSession();

    if (!session) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 },
        );
    }

    const staff = await getActiveStaff(session);

    if (!staff) {
        return NextResponse.json(
            { error: "Staff account is inactive" },
            { status: 403 },
        );
    }

    try {
        const leaveRequests = await prisma.leaveRequest.findMany({
            where: {
                staffId: staff.id,
            },
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                leaveType: true,
                startDate: true,
                endDate: true,
                reason: true,
                status: true,
                adminNote: true,
                approvedAt: true,
                createdAt: true,
            },
        });

        return NextResponse.json({
            leaveRequests: leaveRequests.map(formatLeaveRequest),
        });
    } catch (error) {
        console.error("Staff leave history error:", error);

        return NextResponse.json(
            { error: "Unable to load leave requests" },
            { status: 500 },
        );
    }
}

export async function POST(request: Request) {
    const session = await getStaffSession();

    if (!session) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 },
        );
    }

    const staff = await getActiveStaff(session);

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

    if (!body || typeof body !== "object") {
        return NextResponse.json(
            { error: "Invalid request body" },
            { status: 400 },
        );
    }

    const payload = body as Record<string, unknown>;

    const { leaveType, startDate, endDate, reason } = payload;

    const duration: LeaveDuration =
        payload.duration === undefined ? "FULL_DAY" : payload.duration as LeaveDuration;

    if (
        typeof leaveType !== "string" ||
        !LEAVE_TYPES.includes(leaveType as LeaveType)
    ) {
        return NextResponse.json(
            { error: "Please select a valid leave type" },
            { status: 400 },
        );
    }

    if (
        duration !== "FULL_DAY" &&
        duration !== "HALF_DAY"
    ) {
        return NextResponse.json(
            { error: "Please select a valid leave duration" },
            { status: 400 },
        );
    }

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
        return NextResponse.json(
            { error: "Please provide valid leave dates" },
            { status: 400 },
        );
    }

    if (endDate < startDate) {
        return NextResponse.json(
            { error: "End date cannot be before start date" },
            { status: 400 },
        );
    }

    if (duration === "HALF_DAY" && startDate !== endDate) {
        return NextResponse.json(
            { error: "Half-day leave can only be applied for one date" },
            { status: 400 },
        );
    }

    const start = toLeaveDate(startDate);
    const end = toLeaveDate(endDate);

    if (
        reason !== undefined &&
        reason !== null &&
        typeof reason !== "string"
    ) {
        return NextResponse.json(
            { error: "Invalid leave reason" },
            { status: 400 },
        );
    }

    const trimmedReason =
        typeof reason === "string" ? reason.trim() : "";

    if (trimmedReason.length > 2000) {
        return NextResponse.json(
            { error: "Leave reason cannot exceed 2000 characters" },
            { status: 400 },
        );
    }

    try {
        const overlappingRequest = await prisma.leaveRequest.findFirst({
            where: {
                staffId: staff.id,
                status: {
                    in: ["PENDING", "APPROVED"],
                },
                startDate: {
                    lte: end,
                },
                endDate: {
                    gte: start,
                },
            },
            select: {
                id: true,
            },
        });

        if (overlappingRequest) {
            return NextResponse.json(
                {
                    error: "You already have a pending or approved leave request for these dates.",
                },
                { status: 409 },
            );
        }

        const storedLeaveType =
            duration === "HALF_DAY"
                ? `${leaveType}_HALF`
                : leaveType;

        const leaveRequest = await prisma.leaveRequest.create({
            data: {
                staffId: staff.id,
                leaveType: storedLeaveType,
                startDate: start,
                endDate: end,
                reason: trimmedReason || null,
            },
            select: {
                id: true,
                leaveType: true,
                startDate: true,
                endDate: true,
                reason: true,
                status: true,
                createdAt: true,
            },
        });

        return NextResponse.json(
            { leaveRequest: formatLeaveRequest(leaveRequest) },
            { status: 201 },
        );
    } catch (error) {
        console.error("Staff leave application error:", error);

        return NextResponse.json(
            { error: "Unable to submit leave request" },
            { status: 500 },
        );
    }
}

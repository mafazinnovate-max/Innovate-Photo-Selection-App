
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

const allowedStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;

function getTodayISTDate() {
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

async function getAdminSession() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return null;
    }

    const session = await verifyAuthToken(token);

    if (
        !session ||
        session.role !== "admin" ||
        !session.adminId ||
        !session.studioId
    ) {
        return null;
    }

    return session;
}

export async function GET(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const { searchParams } = new URL(request.url);
        const status = searchParams.get("status");

        if (
            status &&
            !allowedStatuses.includes(
                status as (typeof allowedStatuses)[number],
            )
        ) {
            return NextResponse.json(
                { error: "Invalid leave status." },
                { status: 400 },
            );
        }

        const leaveRequests = await prisma.leaveRequest.findMany({
            where: {
                staff: {
                    is: {
                        studioId: session.studioId,
                    },
                },
                ...(status
                    ? { status: status as (typeof allowedStatuses)[number] }
                    : {}),
            },
            include: {
                staff: {
                    select: {
                        id: true,
                        employeeId: true,
                        fullName: true,
                        designation: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return NextResponse.json({ leaveRequests });
    } catch (error) {
        console.error("Admin leave requests GET error:", error);

        return NextResponse.json(
            { error: "Could not fetch leave requests." },
            { status: 500 },
        );
    }
}

export async function PATCH(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        const { leaveRequestId, action, adminNote } = body;

        if (
            typeof leaveRequestId !== "string" ||
            !leaveRequestId.trim()
        ) {
            return NextResponse.json(
                { error: "Leave request ID is required." },
                { status: 400 },
            );
        }

        if (action !== "APPROVE" && action !== "REJECT") {
            return NextResponse.json(
                { error: "Invalid action." },
                { status: 400 },
            );
        }

        if (
            adminNote !== undefined &&
            adminNote !== null &&
            typeof adminNote !== "string"
        ) {
            return NextResponse.json(
                { error: "Invalid admin note." },
                { status: 400 },
            );
        }

        const note =
            typeof adminNote === "string"
                ? adminNote.trim()
                : null;

        if (note && note.length > 2000) {
            return NextResponse.json(
                { error: "Admin note cannot exceed 2000 characters." },
                { status: 400 },
            );
        }

        const requestId = leaveRequestId.trim();

        const existingRequest = await prisma.leaveRequest.findFirst({
            where: {
                id: requestId,
                staff: {
                    is: {
                        studioId: session.studioId,
                    },
                },
            },
            select: {
                status: true,
                startDate: true,
            },
        });

        if (!existingRequest) {
            return NextResponse.json(
                { error: "Leave request not found." },
                { status: 404 },
            );
        }

        let updated;

        if (action === "APPROVE") {
            if (existingRequest.status !== "PENDING") {
                return NextResponse.json(
                    { error: "Only pending leave requests can be approved." },
                    { status: 409 },
                );
            }

            updated = await prisma.leaveRequest.updateMany({
                where: {
                    id: requestId,
                    status: "PENDING",
                    staff: {
                        is: {
                            studioId: session.studioId,
                        },
                    },
                },
                data: {
                    status: "APPROVED",
                    approvedByAdminId: session.adminId,
                    approvedAt: new Date(),
                    adminNote: note,
                },
            });
        } else if (existingRequest.status === "PENDING") {
            // Keep the existing pending-request rejection behavior.
            updated = await prisma.leaveRequest.updateMany({
                where: {
                    id: requestId,
                    status: "PENDING",
                    staff: {
                        is: {
                            studioId: session.studioId,
                        },
                    },
                },
                data: {
                    status: "REJECTED",
                    approvedByAdminId: session.adminId,
                    approvedAt: new Date(),
                    adminNote: note,
                },
            });
        } else if (existingRequest.status === "APPROVED") {
            // Approved leave can only be rejected before its start date.
            const todayIST = getTodayISTDate();
            const todayDate = new Date(`${todayIST}T00:00:00.000Z`);

            if (existingRequest.startDate <= todayDate) {
                return NextResponse.json(
                    {
                        error:
                            "Approved leave can only be rejected before its start date.",
                    },
                    { status: 409 },
                );
            }

            // Preserve the original approval metadata.
            // The date condition is repeated here to protect against a race.
            updated = await prisma.leaveRequest.updateMany({
                where: {
                    id: requestId,
                    status: "APPROVED",
                    startDate: {
                        gt: todayDate,
                    },
                    staff: {
                        is: {
                            studioId: session.studioId,
                        },
                    },
                },
                data: {
                    status: "REJECTED",
                    adminNote: note,
                },
            });
        } else {
            return NextResponse.json(
                {
                    error:
                        "This leave request has already been rejected or processed.",
                },
                { status: 409 },
            );
        }

        if (updated.count === 0) {
            return NextResponse.json(
                {
                    error:
                        "Leave request could not be updated. It may have already been processed or its start date may have arrived.",
                },
                { status: 409 },
            );
        }

        const leaveRequest = await prisma.leaveRequest.findFirst({
            where: {
                id: requestId,
                staff: {
                    is: {
                        studioId: session.studioId,
                    },
                },
            },
            include: {
                staff: {
                    select: {
                        id: true,
                        employeeId: true,
                        fullName: true,
                        designation: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            leaveRequest,
        });
    } catch (error) {
        console.error("Admin leave requests PATCH error:", error);

        return NextResponse.json(
            { error: "Could not update leave request." },
            { status: 500 },
        );
    }
}

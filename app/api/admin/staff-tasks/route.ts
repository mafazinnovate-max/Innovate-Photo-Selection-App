
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

async function getAdminSession() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) return null;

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

function parseTaskDate(value: unknown): Date | null {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        return null;
    }

    return date;
}

// GET: Fetch active staff and assigned tasks
export async function GET() {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const [staff, tasks] = await Promise.all([
            prisma.staff.findMany({
                where: {
                    studioId: session.studioId,
                    isActive: true,
                },
                select: {
                    id: true,
                    employeeId: true,
                    fullName: true,
                    designation: true,
                },
                orderBy: {
                    fullName: "asc",
                },
            }),

            prisma.staffTask.findMany({
                where: {
                    studioId: session.studioId,
                },
                select: {
                    id: true,
                    staffId: true,
                    title: true,
                    description: true,
                    taskDate: true,
                    staffCompleted: true,
                    staffCompletedAt: true,
                    adminVerified: true,
                    adminVerifiedAt: true,
                    createdAt: true,
                    updatedAt: true,
                    staff: {
                        select: {
                            employeeId: true,
                            fullName: true,
                            designation: true,
                        },
                    },
                },
                orderBy: [
                    { taskDate: "desc" },
                    { createdAt: "desc" },
                ],
            }),
        ]);

        return NextResponse.json({
            staff,
            tasks: tasks.map((task) => ({
                ...task,
                taskDate: task.taskDate.toISOString().slice(0, 10),
                staffCompletedAt:
                    task.staffCompletedAt?.toISOString() ?? null,
                adminVerifiedAt:
                    task.adminVerifiedAt?.toISOString() ?? null,
                createdAt: task.createdAt.toISOString(),
                updatedAt: task.updatedAt.toISOString(),
            })),
        });
    } catch (error) {
        console.error("Fetch staff tasks error:", error);

        return NextResponse.json(
            { error: "Unable to fetch tasks." },
            { status: 500 },
        );
    }
}

// POST: Assign a task to staff
export async function POST(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        const data = body as Record<string, unknown>;

        const staffId =
            typeof data.staffId === "string" ? data.staffId.trim() : "";
        const title =
            typeof data.title === "string" ? data.title.trim() : "";
        const description =
            typeof data.description === "string"
                ? data.description.trim()
                : "";
        const taskDate = parseTaskDate(data.taskDate);

        if (!staffId || !title || !taskDate) {
            return NextResponse.json(
                { error: "Please provide a staff member, task title and valid date." },
                { status: 400 },
            );
        }

        if (title.length > 200 || description.length > 5000) {
            return NextResponse.json(
                { error: "Task title or description is too long." },
                { status: 400 },
            );
        }

        const staff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
                isActive: true,
            },
            select: { id: true },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Active staff member not found." },
                { status: 404 },
            );
        }

        const task = await prisma.staffTask.create({
            data: {
                studioId: session.studioId!,
                staffId: staff.id,
                assignedByAdminId: session.adminId!,
                title,
                description: description || null,
                taskDate,
            },
            select: {
                id: true,
                staffId: true,
                title: true,
                description: true,
                taskDate: true,
                staffCompleted: true,
                adminVerified: true,
                createdAt: true,
            },
        });

        return NextResponse.json({
            task: {
                ...task,
                taskDate: task.taskDate.toISOString().slice(0, 10),
                createdAt: task.createdAt.toISOString(),
            },
        }, { status: 201 });
    } catch (error) {
        console.error("Assign staff task error:", error);

        return NextResponse.json(
            { error: "Unable to assign task." },
            { status: 500 },
        );
    }
}

// PATCH: Admin can update only Admin Verified status
export async function PATCH(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        const data = body as Record<string, unknown>;
        const taskId =
            typeof data.taskId === "string" ? data.taskId.trim() : "";

        if (!taskId || typeof data.adminVerified !== "boolean") {
            return NextResponse.json(
                { error: "Invalid task verification details." },
                { status: 400 },
            );
        }

        const task = await prisma.staffTask.findFirst({
            where: {
                id: taskId,
                studioId: session.studioId,
            },
            select: {
                id: true,
                staffCompleted: true,
            },
        });

        if (!task) {
            return NextResponse.json(
                { error: "Task not found." },
                { status: 404 },
            );
        }

        if (data.adminVerified && !task.staffCompleted) {
            return NextResponse.json(
                { error: "Staff must complete the task before admin verification." },
                { status: 400 },
            );
        }

        const updated = await prisma.staffTask.update({
            where: {
                id: task.id,
            },
            data: {
                adminVerified: data.adminVerified,
                adminVerifiedAt: data.adminVerified ? new Date() : null,
            },
            select: {
                id: true,
                staffCompleted: true,
                adminVerified: true,
                adminVerifiedAt: true,
            },
        });

        return NextResponse.json({
            task: {
                ...updated,
                adminVerifiedAt:
                    updated.adminVerifiedAt?.toISOString() ?? null,
            },
        });
    } catch (error) {
        console.error("Update task verification error:", error);

        return NextResponse.json(
            { error: "Unable to update task verification." },
            { status: 500 },
        );
    }
}


// DELETE: Admin bulk deletes selected tasks for one staff member
export async function DELETE(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 },
            );
        }

        const data = body as Record<string, unknown>;

        const staffId =
            typeof data.staffId === "string" ? data.staffId.trim() : "";

        const taskIds: string[] = Array.isArray(data.taskIds)
            ? Array.from(
                  new Set<string>(
                      data.taskIds.filter(
                          (id: unknown): id is string =>
                              typeof id === "string" &&
                              id.trim().length > 0,
                      ),
                  ),
              )
            : [];

        if (
            !staffId ||
            taskIds.length === 0 ||
            taskIds.length > 500
        ) {
            return NextResponse.json(
                { error: "Valid staffId and taskIds are required." },
                { status: 400 },
            );
        }

        const staff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
            select: {
                id: true,
            },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Staff member not found." },
                { status: 404 },
            );
        }

        const result = await prisma.staffTask.deleteMany({
            where: {
                id: { in: taskIds },
                staffId: staff.id,
                studioId: session.studioId,
            },
        });

        return NextResponse.json({
            success: true,
            deletedCount: result.count,
        });
    } catch (error) {
        console.error("Bulk delete staff tasks error:", error);

        return NextResponse.json(
            { error: "Unable to delete selected tasks." },
            { status: 500 },
        );
    }
}


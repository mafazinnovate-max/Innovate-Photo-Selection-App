
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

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

// GET: Fetch tasks assigned to the logged-in staff member
export async function GET() {
    try {
        const session = await getStaffSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const tasks = await prisma.staffTask.findMany({
            where: {
                staffId: session.staffId,
                studioId: session.studioId,
            },
            select: {
                id: true,
                title: true,
                description: true,
                taskDate: true,
                staffCompleted: true,
                staffCompletedAt: true,
                adminVerified: true,
                adminVerifiedAt: true,
                createdAt: true,
            },
            orderBy: [
                { taskDate: "desc" },
                { createdAt: "desc" },
            ],
        });

        return NextResponse.json({
            tasks: tasks.map((task) => ({
                ...task,
                taskDate: task.taskDate.toISOString().slice(0, 10),
                staffCompletedAt:
                    task.staffCompletedAt?.toISOString() ?? null,
                adminVerifiedAt:
                    task.adminVerifiedAt?.toISOString() ?? null,
                createdAt: task.createdAt.toISOString(),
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

// PATCH: Staff can update only Staff Completed status
export async function PATCH(request: Request) {
    try {
        const session = await getStaffSession();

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

        if (!taskId || typeof data.staffCompleted !== "boolean") {
            return NextResponse.json(
                { error: "Invalid task completion details." },
                { status: 400 },
            );
        }

        const task = await prisma.staffTask.findFirst({
            where: {
                id: taskId,
                staffId: session.staffId,
                studioId: session.studioId,
            },
            select: {
                id: true,
            },
        });

        if (!task) {
            return NextResponse.json(
                { error: "Task not found." },
                { status: 404 },
            );
        }

        const updated = await prisma.staffTask.update({
            where: {
                id: task.id,
            },
            data: {
                staffCompleted: data.staffCompleted,
                staffCompletedAt: data.staffCompleted
                    ? new Date()
                    : null,
            },
            select: {
                id: true,
                staffCompleted: true,
                staffCompletedAt: true,
                adminVerified: true,
                adminVerifiedAt: true,
            },
        });

        return NextResponse.json({
            task: {
                ...updated,
                staffCompletedAt:
                    updated.staffCompletedAt?.toISOString() ?? null,
                adminVerifiedAt:
                    updated.adminVerifiedAt?.toISOString() ?? null,
            },
        });
    } catch (error) {
        console.error("Update staff task error:", error);

        return NextResponse.json(
            { error: "Unable to update task." },
            { status: 500 },
        );
    }
}

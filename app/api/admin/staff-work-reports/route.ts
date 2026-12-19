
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

function isValidDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

// GET: Fetch studio staff, or historical work reports for one staff member.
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
        const staffId = searchParams.get("staffId");
        const date = searchParams.get("date");

        // No staffId: return all studio staff, including inactive staff.
        if (!staffId) {
            const staff = await prisma.staff.findMany({
                where: {
                    studioId: session.studioId,
                },
                select: {
                    id: true,
                    employeeId: true,
                    fullName: true,
                    designation: true,
                    isActive: true,
                },
                orderBy: {
                    fullName: "asc",
                },
            });

            return NextResponse.json({ staff });
        }

        if (date && !isValidDate(date)) {
            return NextResponse.json(
                { error: "Invalid date. Expected YYYY-MM-DD." },
                { status: 400 },
            );
        }

        // Confirm that this staff member belongs to the admin's studio.
        const staff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
            select: {
                id: true,
                employeeId: true,
                fullName: true,
                designation: true,
                isActive: true,
            },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Staff member not found." },
                { status: 404 },
            );
        }

        const reports = await prisma.attendanceRecord.findMany({
            where: {
                staffId: staff.id,
                workReport: {
                    not: null,
                },
                ...(date
                    ? {
                          date: new Date(`${date}T00:00:00.000Z`),
                      }
                    : {}),
            },
            select: {
                id: true,
                date: true,
                workReport: true,
                checkIn: true,
                checkOut: true,
            },
            orderBy: [
                { date: "desc" },
                { checkOut: "desc" },
            ],
        });

        return NextResponse.json({
            staff,
            reports: reports
                .filter((report) => report.workReport?.trim())
                .map((report) => ({
                    id: report.id,
                    date: report.date.toISOString().slice(0, 10),
                    workReport: report.workReport,
                    checkIn: report.checkIn?.toISOString() ?? null,
                    checkOut: report.checkOut?.toISOString() ?? null,
                })),
        });
    } catch (error) {
        console.error("Fetch staff work reports error:", error);

        return NextResponse.json(
            { error: "Unable to fetch work reports." },
            { status: 500 },
        );
    }
}


export async function DELETE(request: Request) {
    try {
        const session = await getAdminSession();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const body = await request.json();

        const staffId =
            typeof body.staffId === "string" ? body.staffId : "";
const reportIds: string[] = Array.isArray(body.reportIds)
    ? Array.from(
          new Set<string>(
              body.reportIds.filter(
                  (id: unknown): id is string =>
                      typeof id === "string" && id.trim().length > 0,
              ),
          ),
      )
    : [];

        if (!staffId || reportIds.length === 0 || reportIds.length > 500) {
            return NextResponse.json(
                { error: "Valid staffId and reportIds are required." },
                { status: 400 },
            );
        }

        const staff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
            select: { id: true },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Staff member not found." },
                { status: 404 },
            );
        }

        const result = await prisma.attendanceRecord.updateMany({
            where: {
                id: { in: reportIds },
                staffId: staff.id,
                workReport: { not: null },
            },
            data: {
                workReport: null,
            },
        });

        return NextResponse.json({
            success: true,
            deletedCount: result.count,
        });
    } catch (error) {
        console.error("Bulk delete work reports error:", error);

        return NextResponse.json(
            { error: "Unable to delete selected work reports." },
            { status: 500 },
        );
    }
}


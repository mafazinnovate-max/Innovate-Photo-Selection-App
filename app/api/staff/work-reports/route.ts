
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

export async function GET() {
    try {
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
                studio: {
                    isActive: true,
                },
            },
            select: {
                id: true,
            },
        });

        if (!staff) {
            return NextResponse.json(
                { error: "Staff account is inactive" },
                { status: 403 },
            );
        }

        const reports = await prisma.attendanceRecord.findMany({
            where: {
                staffId: staff.id,
                workReport: {
                    not: null,
                },
            },
            select: {
                id: true,
                date: true,
                workReport: true,
            },
            orderBy: {
                date: "desc",
            },
        });

        return NextResponse.json({
            reports: reports
                .filter((report) => report.workReport?.trim())
                .map((report) => ({
                    id: report.id,
                    date: report.date.toISOString().slice(0, 10),
                    workReport: report.workReport,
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

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

function isValidDate(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

export async function PUT(request: Request) {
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

    const { weekdays, dates } = body as {
        weekdays?: unknown;
        dates?: unknown;
    };

    if (
        !Array.isArray(weekdays) ||
        !weekdays.every(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6,
        ) ||
        !Array.isArray(dates) ||
        !dates.every(isValidDate)
    ) {
        return NextResponse.json(
            { error: "Invalid holiday weekdays or dates" },
            { status: 400 },
        );
    }

    const holidays = {
        weekdays: [...new Set(weekdays as number[])],
        dates: [...new Set(dates as string[])],
    };

    const studio = await prisma.studio.findUnique({
        where: { id: session.studioId },
        select: { id: true },
    });

    if (!studio) {
        return NextResponse.json(
            { error: "Studio not found" },
            { status: 404 },
        );
    }

    await prisma.studio.update({
        where: { id: studio.id },
        data: { commonHolidays: holidays },
    });

    return NextResponse.json({ holidays });
}
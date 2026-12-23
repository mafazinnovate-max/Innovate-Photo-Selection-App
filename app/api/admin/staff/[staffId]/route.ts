
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

type RouteContext = {
    params: Promise<{ staffId: string }>;
};

export async function PATCH(
    request: Request,
    context: RouteContext,
) {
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

    const { staffId } = await context.params;

    if (!staffId) {
        return NextResponse.json(
            { error: "Staff ID is required." },
            { status: 400 },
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

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json(
            { error: "Invalid request body." },
            { status: 400 },
        );
    }

    const data = body as Record<string, unknown>;

    try {
        const existingStaff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
            select: {
    id: true,
    salary: true,
    salaryType: true,
    joiningDate: true,
},
        });

        if (!existingStaff) {
            return NextResponse.json(
                { error: "Staff not found." },
                { status: 404 },
            );
        }

        // Activate or deactivate only.
        if (typeof data.isActive === "boolean") {
            const staff = await prisma.staff.update({
                where: { id: existingStaff.id },
                data: { isActive: data.isActive },
                select: {
                    id: true,
                    isActive: true,
                },
            });

            return NextResponse.json({ staff });
        }

        // Edit staff details. Employee ID and login credentials
        // are intentionally not accepted here.
        const fullName =
            typeof data.fullName === "string" ? data.fullName.trim() : "";
        const phone =
            typeof data.phone === "string" ? data.phone.trim() : "";
        const email =
            typeof data.email === "string" ? data.email.trim() : "";
        const designation =
            typeof data.designation === "string"
                ? data.designation.trim()
                : "";
        const joiningDate =
            typeof data.joiningDate === "string" ? data.joiningDate : "";
        const salaryType =
            data.salaryType === "DAILY" ? "DAILY" : "MONTHLY";
        const salaryText =
            typeof data.salary === "string" ||
            typeof data.salary === "number"
                ? String(data.salary).trim()
                : "";

        if (
            !fullName ||
            !phone ||
            !/^\d+$/.test(phone) ||
            !designation ||
            !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)
        ) {
            return NextResponse.json(
                {
                    error: "Please provide valid staff details. Phone must contain digits only.",
                },
                { status: 400 },
            );
        }

        const parsedJoiningDate = new Date(
            `${joiningDate}T00:00:00.000Z`,
        );

        if (
            Number.isNaN(parsedJoiningDate.getTime()) ||
            parsedJoiningDate.toISOString().slice(0, 10) !== joiningDate
        ) {
            return NextResponse.json(
                { error: "Invalid joining date." },
                { status: 400 },
            );
        }

        let salary: Prisma.Decimal | null = null;

        if (salaryText) {
            if (!/^\d+(\.\d{1,2})?$/.test(salaryText)) {
                return NextResponse.json(
                    { error: "Salary must be a valid non-negative amount." },
                    { status: 400 },
                );
            }

            salary = new Prisma.Decimal(salaryText);
        }

       const now = new Date();

const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
}).formatToParts(now);

const year = Number(dateParts.find((part) => part.type === "year")?.value);
const month = Number(dateParts.find((part) => part.type === "month")?.value);

const currentMonth = new Date(Date.UTC(year, month - 1, 1));

const salaryChanged =
    existingStaff.salary?.toString() !== salary?.toString() ||
    existingStaff.salaryType !== salaryType;

const staff = await prisma.$transaction(async (tx) => {
    const joiningMonth = new Date(
        Date.UTC(
            parsedJoiningDate.getUTCFullYear(),
            parsedJoiningDate.getUTCMonth(),
            1,
        ),
    );

    const firstSalaryHistory =
        await tx.staffSalaryHistory.findFirst({
            where: {
                staffId: existingStaff.id,
            },
            orderBy: {
                effectiveFromMonth: "asc",
            },
        });

    if (!firstSalaryHistory) {
        await tx.staffSalaryHistory.create({
            data: {
                staffId: existingStaff.id,
                effectiveFromMonth: joiningMonth,
                salary,
                salaryType,
            },
        });
    } else if (
        joiningMonth < firstSalaryHistory.effectiveFromMonth
    ) {
        await tx.staffSalaryHistory.create({
            data: {
                staffId: existingStaff.id,
                effectiveFromMonth: joiningMonth,
                salary: firstSalaryHistory.salary,
                salaryType: firstSalaryHistory.salaryType,
            },
        });
    }

    if (salaryChanged) {
        await tx.staffSalaryHistory.upsert({
            where: {
                staffId_effectiveFromMonth: {
                    staffId: existingStaff.id,
                    effectiveFromMonth: currentMonth,
                },
            },
            create: {
                staffId: existingStaff.id,
                effectiveFromMonth: currentMonth,
                salary,
                salaryType,
            },
            update: {
                salary,
                salaryType,
            },
        });
    }

    return tx.staff.update({
        where: { id: existingStaff.id },
        data: {
            fullName,
            phone,
            email: email || null,
            designation,
            joiningDate: parsedJoiningDate,
            salary,
            salaryType,
        },
        select: {
            id: true,
            employeeId: true,
            fullName: true,
            phone: true,
            email: true,
            designation: true,
            joiningDate: true,
            isActive: true,
            salary: true,
            salaryType: true,
        },
    });
});

        return NextResponse.json({
            staff: {
                ...staff,
                joiningDate: staff.joiningDate.toISOString(),
                salary: staff.salary?.toString() ?? null,
            },
        });
    } catch (error) {
        console.error("Update staff error:", error);

        return NextResponse.json(
            { error: "Unable to update staff right now." },
            { status: 500 },
        );
    }
}



export async function DELETE(
    request: Request,
    context: RouteContext,
) {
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

    const { staffId } = await context.params;

    if (!staffId) {
        return NextResponse.json(
            { error: "Staff ID is required." },
            { status: 400 },
        );
    }

    try {
        const deletedStaff = await prisma.staff.deleteMany({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
        });

        if (deletedStaff.count === 0) {
            return NextResponse.json(
                { error: "Staff not found." },
                { status: 404 },
            );
        }

        return NextResponse.json({
            success: true,
            message: "Staff deleted successfully.",
        });
    } catch (error) {
        console.error("Delete staff error:", error);

        return NextResponse.json(
            { error: "Unable to delete staff right now." },
            { status: 500 },
        );
    }
}

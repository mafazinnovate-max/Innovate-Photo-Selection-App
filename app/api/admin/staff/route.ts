
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

function makeTemporaryPassword() {
    return randomBytes(9).toString("base64url");
}

function getStudioPrefix(studioName: string) {
    const letters = studioName.toLowerCase().replace(/[^a-z]/g, "");
    return (letters.slice(0, 3) || "stu").padEnd(3, "x");
}

function nextNumber(values: string[], prefix: string) {
    let highest = 0;

    for (const value of values) {
        if (!value.startsWith(prefix)) continue;

        const suffix = value.slice(prefix.length);
        if (!/^\d+$/.test(suffix)) continue;

        highest = Math.max(highest, Number(suffix));
    }

    return highest + 1;
}

export async function POST(request: Request) {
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

    const data = body as Record<string, unknown>;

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
        typeof data.salary === "string" ? data.salary.trim() : "";

    if (
        !fullName ||
        !phone ||
        !/^\d+$/.test(phone) ||
        !designation ||
        !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)
    ) {
        return NextResponse.json(
            { error: "Please provide valid staff details. Phone must contain digits only." },
            { status: 400 },
        );
    }

    const parsedJoiningDate = new Date(`${joiningDate}T00:00:00.000Z`);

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

    const temporaryPassword = makeTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    try {
        const staff = await prisma.$transaction(
            async (tx) => {
                const studio = await tx.studio.findUnique({
                    where: { id: session.studioId },
                    select: {
                        id: true,
                        name: true,
                        attendanceCode: true,
                    },
                });

                if (!studio) {
                    throw new Error("STUDIO_NOT_FOUND");
                }

                let studioCode = studio.attendanceCode;

                if (!studioCode) {
                    const prefix = getStudioPrefix(studio.name);
                    const existingCodes = await tx.studio.findMany({
                        where: {
                            attendanceCode: { startsWith: prefix },
                        },
                        select: { attendanceCode: true },
                    });

                    const nextCodeNumber = nextNumber(
                        existingCodes
                            .map((item) => item.attendanceCode)
                            .filter((value): value is string => Boolean(value)),
                        prefix,
                    );

                    studioCode = `${prefix}${String(nextCodeNumber).padStart(3, "0")}`;

                    await tx.studio.update({
                        where: { id: studio.id },
                        data: { attendanceCode: studioCode },
                    });
                }

                const existingStaffIds = await tx.staff.findMany({
                    where: {
                        studioId: studio.id,
                        employeeId: { startsWith: `${studioCode}-` },
                    },
                    select: { employeeId: true },
                });

                const nextStaffNumber = nextNumber(
                    existingStaffIds.map((item) => item.employeeId),
                    `${studioCode}-`,
                );

                const employeeId =
                    `${studioCode}-${String(nextStaffNumber).padStart(3, "0")}`;

                const createdStaff = await tx.staff.create({
                    data: {
                        studioId: studio.id,
                        employeeId,
                        fullName,
                        phone,
                        email: email || null,
                        designation,
                        joiningDate: parsedJoiningDate,
                        salary,
                        salaryType,
                        passwordHash,
                        mustChangePassword: true,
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

                const joiningMonth = new Date(
    Date.UTC(
        parsedJoiningDate.getUTCFullYear(),
        parsedJoiningDate.getUTCMonth(),
        1,
    ),
);

await tx.staffSalaryHistory.create({
    data: {
        staffId: createdStaff.id,
        effectiveFromMonth: joiningMonth,
        salary,
        salaryType,
    },
});

                // Create a separate authentication secret for this staff account.
                await tx.authSecret.create({
                    data: {
                        staffId: createdStaff.id,
                        secret: randomBytes(32).toString("hex"),
                    },
                });

                return createdStaff;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return NextResponse.json({
            staff: {
                ...staff,
                joiningDate: staff.joiningDate.toISOString(),
                salary: staff.salary?.toString() ?? null,
            },
            temporaryPassword,
        });
    } catch (error) {
        if (error instanceof Error && error.message === "STUDIO_NOT_FOUND") {
            return NextResponse.json(
                { error: "Studio not found." },
                { status: 404 },
            );
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            (error.code === "P2002" || error.code === "P2034")
        ) {
            return NextResponse.json(
                { error: "A staff ID conflict occurred. Please try again." },
                { status: 409 },
            );
        }

        console.error("Create staff error:", error);

        return NextResponse.json(
            { error: "Unable to create staff right now." },
            { status: 500 },
        );
    }
}

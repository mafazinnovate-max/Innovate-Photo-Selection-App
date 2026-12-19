
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

type RouteContext = {
    params: Promise<{ staffId: string }>;
};

function makeTemporaryPassword() {
    return randomBytes(9).toString("base64url");
}

export async function POST(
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

    if (
        !session ||
        session.role !== "admin" ||
        !session.studioId
    ) {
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
        const existingStaff = await prisma.staff.findFirst({
            where: {
                id: staffId,
                studioId: session.studioId,
            },
            select: {
                id: true,
                mustChangePassword: true,
            },
        });

        if (!existingStaff) {
            return NextResponse.json(
                { error: "Staff not found." },
                { status: 404 },
            );
        }

        if (!existingStaff.mustChangePassword) {
            return NextResponse.json(
                {
                    error: "This staff member has already changed their password.",
                },
                { status: 409 },
            );
        }

        const temporaryPassword = makeTemporaryPassword();

        const passwordHash = await bcrypt.hash(
            temporaryPassword,
            12,
        );

        // Update only if the staff member still
        // has the temporary-password status.
        const updated = await prisma.staff.updateMany({
            where: {
                id: existingStaff.id,
                studioId: session.studioId,
                mustChangePassword: true,
            },
            data: {
                passwordHash,
            },
        });

        if (updated.count !== 1) {
            return NextResponse.json(
                {
                    error: "Password status has changed. Please refresh and try again.",
                },
                { status: 409 },
            );
        }

        return NextResponse.json({
            success: true,
            temporaryPassword,
        });
    } catch (error) {
        console.error(
            "Regenerate staff temporary password error:",
            error,
        );

        return NextResponse.json(
            { error: "Unable to generate a temporary password right now." },
            { status: 500 },
        );
    }
}

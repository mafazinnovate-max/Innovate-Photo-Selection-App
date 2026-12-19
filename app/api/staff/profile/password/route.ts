import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

function fail(message: string, status: number) {
    return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth-token")?.value;

        if (!token) {
            return fail("Unauthorized.", 401);
        }

        const session = await verifyAuthToken(token);

        if (
            !session ||
            session.role !== "staff" ||
            !session.staffId ||
            !session.studioId
        ) {
            return fail("Unauthorized.", 401);
        }

        const body = await request.json();

        const currentPassword =
            typeof body.currentPassword === "string" ? body.currentPassword : "";
        const newPassword =
            typeof body.newPassword === "string" ? body.newPassword : "";
        const confirmPassword =
            typeof body.confirmPassword === "string" ? body.confirmPassword : "";

        if (!currentPassword || !newPassword || !confirmPassword) {
            return fail("Please fill in all password fields.", 400);
        }

        if (newPassword.length < 8) {
            return fail("Password must be at least 8 characters.", 400);
        }

        if (!/[A-Z]/.test(newPassword)) {
            return fail(
                "Password must contain at least one uppercase letter.",
                400,
            );
        }

        if (!/[^A-Za-z0-9]/.test(newPassword)) {
            return fail(
                "Password must contain at least one special character.",
                400,
            );
        }

        if (newPassword !== confirmPassword) {
            return fail("Passwords do not match.", 400);
        }

        const staff = await prisma.staff.findFirst({
            where: {
                id: session.staffId,
                studioId: session.studioId,
                isActive: true,
            },
            select: {
                id: true,
                passwordHash: true,
            },
        });

        if (!staff) {
            return fail("Staff account not found or inactive.", 404);
        }

        const storedHash = staff.passwordHash;

        if (!storedHash) {
            return fail("No password is set for this account.", 400);
        }

        const currentIsCorrect = await bcrypt.compare(
            currentPassword,
            storedHash,
        );

        if (!currentIsCorrect) {
            return fail("Current password is incorrect.", 400);
        }

        const sameAsCurrent = await bcrypt.compare(
            newPassword,
            storedHash,
        );

        if (sameAsCurrent) {
            return fail(
                "New password must be different from the current one.",
                400,
            );
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        await prisma.staff.update({
            where: {
                id: staff.id,
            },
            data: {
                passwordHash,
                mustChangePassword: false,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Password changed successfully.",
        });
    } catch (error) {
        console.error("Failed to change staff password:", error);

        return fail("Failed to change password.", 500);
    }
}
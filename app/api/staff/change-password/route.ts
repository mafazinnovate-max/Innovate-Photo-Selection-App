import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

export async function POST(request: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth-token")?.value;

        if (!token) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Unauthorized.",
                },
                { status: 401 }
            );
        }

        const session = await verifyAuthToken(token);

        if (
            !session ||
            session.role !== "staff" ||
            !session.staffId ||
            !session.studioId
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Unauthorized.",
                },
                { status: 401 }
            );
        }

        const body = await request.json();

        const newPassword =
            typeof body.newPassword === "string"
                ? body.newPassword
                : "";

        const confirmPassword =
            typeof body.confirmPassword === "string"
                ? body.confirmPassword
                : "";

        if (!newPassword || !confirmPassword) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please fill in all password fields.",
                },
                { status: 400 }
            );
        }

        if (newPassword.length < 8) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Password must be at least 8 characters.",
                },
                { status: 400 }
            );
        }

        if (!/[A-Z]/.test(newPassword)) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Password must contain at least one uppercase letter.",
                },
                { status: 400 }
            );
        }

        if (!/[^A-Za-z0-9]/.test(newPassword)) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Password must contain at least one special character.",
                },
                { status: 400 }
            );
        }

        if (newPassword !== confirmPassword) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Passwords do not match.",
                },
                { status: 400 }
            );
        }

        const staff = await prisma.staff.findFirst({
            where: {
                id: session.staffId,
                studioId: session.studioId,
                isActive: true,
            },
            select: {
                id: true,
                mustChangePassword: true,
            },
        });

        if (!staff) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Staff account not found or inactive.",
                },
                { status: 404 }
            );
        }

        if (!staff.mustChangePassword) {
            return NextResponse.json(
                {
                    success: false,
                    message: "First-login password change is not required.",
                },
                { status: 400 }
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

        return NextResponse.json(
            {
                success: false,
                message: "Failed to change password.",
            },
            { status: 500 }
        );
    }
}
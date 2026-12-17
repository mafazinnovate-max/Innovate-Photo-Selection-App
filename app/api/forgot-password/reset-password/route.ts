
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();

        const accountType =
            typeof body.accountType === "string"
                ? body.accountType.trim().toLowerCase()
                : "";

        const username =
            typeof body.username === "string"
                ? body.username.trim()
                : "";

        const resetToken =
            typeof body.resetToken === "string"
                ? body.resetToken.trim()
                : "";

        const newPassword =
            typeof body.newPassword === "string"
                ? body.newPassword
                : "";

        if (
            !["admin", "staff"].includes(accountType) ||
            !username ||
            !resetToken ||
            !newPassword
        ) {
            return NextResponse.json(
                { message: "Invalid password reset details." },
                { status: 400 },
            );
        }

        if (
            newPassword.length < 8 ||
            !/[A-Z]/.test(newPassword) ||
            !/[^A-Za-z0-9]/.test(newPassword)
        ) {
            return NextResponse.json(
                {
                    message:
                        "Password must contain at least 8 characters, one uppercase letter, and one special character.",
                },
                { status: 400 },
            );
        }

        let accountId = "";

        if (accountType === "admin") {
            const admin = await prisma.admin.findUnique({
                where: { username },
                select: { id: true },
            });

            if (!admin) {
                return NextResponse.json(
                    { message: "Invalid or expired reset session." },
                    { status: 400 },
                );
            }

            accountId = admin.id;
        } else {
            const staffMatches = await prisma.staff.findMany({
                where: { employeeId: username },
                select: { id: true },
                take: 2,
            });

            if (staffMatches.length !== 1) {
                return NextResponse.json(
                    { message: "Invalid or expired reset session." },
                    { status: 400 },
                );
            }

            accountId = staffMatches[0].id;
        }

        const resetRecord = await prisma.passwordResetOtp.findUnique({
            where: {
                accountType_accountId: {
                    accountType,
                    accountId,
                },
            },
        });

        if (
            !resetRecord ||
            !resetRecord.verifiedAt ||
            !resetRecord.resetTokenHash ||
            !resetRecord.resetTokenExpiresAt ||
            resetRecord.resetTokenExpiresAt <= new Date()
        ) {
            return NextResponse.json(
                { message: "Reset session expired. Please verify a new OTP." },
                { status: 400 },
            );
        }

        const tokenValid = await bcrypt.compare(
            resetToken,
            resetRecord.resetTokenHash,
        );

        if (!tokenValid) {
            return NextResponse.json(
                { message: "Invalid or expired reset session." },
                { status: 400 },
            );
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        // Atomically claim the one-time reset token.
        const claimed = await prisma.passwordResetOtp.updateMany({
            where: {
                id: resetRecord.id,
                verifiedAt: resetRecord.verifiedAt,
                resetTokenHash: resetRecord.resetTokenHash,
                resetTokenExpiresAt: { gt: new Date() },
            },
            data: {
                resetTokenHash: null,
                resetTokenExpiresAt: null,
                verifiedAt: null,
            },
        });

        if (claimed.count !== 1) {
            return NextResponse.json(
                { message: "Reset session expired or already used." },
                { status: 400 },
            );
        }

        try {
            if (accountType === "admin") {
                await prisma.admin.update({
                    where: { id: accountId },
                    data: { passwordHash },
                });
            } else {
                await prisma.staff.update({
                    where: { id: accountId },
                    data: {
                        passwordHash,
                        mustChangePassword: false,
                    },
                });
            }

            await prisma.passwordResetOtp.deleteMany({
                where: {
                    id: resetRecord.id,
                    verifiedAt: null,
                    resetTokenHash: null,
                },
            });
        } catch (error) {
            // Do not leave a claimed token behind if password update fails.
            console.error("Password update failed:", error);
            throw error;
        }

        return NextResponse.json({
            success: true,
            message: "Password reset successfully. Please log in with your new password.",
        });
    } catch (error) {
        console.error("Reset password error:", error);

        return NextResponse.json(
            { message: "Something went wrong. Please try again." },
            { status: 500 },
        );
    }
}

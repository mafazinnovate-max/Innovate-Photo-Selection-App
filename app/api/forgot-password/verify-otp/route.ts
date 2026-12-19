
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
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

        const otp =
            typeof body.otp === "string"
                ? body.otp.trim()
                : "";

        if (
            !["admin", "staff"].includes(accountType) ||
            !username ||
            !/^\d{6}$/.test(otp)
        ) {
            return NextResponse.json(
                { message: "Invalid verification details." },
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
                    { message: "Invalid OTP or account details." },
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
                    { message: "Invalid OTP or account details." },
                    { status: 400 },
                );
            }

            accountId = staffMatches[0].id;
        }

        const now = new Date();

        const otpRecord = await prisma.passwordResetOtp.findUnique({
            where: {
                accountType_accountId: {
                    accountType,
                    accountId,
                },
            },
        });

        if (!otpRecord) {
            return NextResponse.json(
                { message: "OTP is invalid or expired. Request a new OTP." },
                { status: 400 },
            );
        }

        if (otpRecord.verifiedAt) {
            return NextResponse.json(
                { message: "This OTP has already been used. Request a new OTP." },
                { status: 400 },
            );
        }

        if (otpRecord.expiresAt <= now) {
            return NextResponse.json(
                { message: "OTP expired. Please request a new OTP." },
                { status: 400 },
            );
        }

        if (otpRecord.attempts >= 5) {
            return NextResponse.json(
                { message: "Maximum OTP attempts reached. Request a new OTP." },
                { status: 429 },
            );
        }

        // Atomically consume one verification attempt.
        const attemptUpdate = await prisma.passwordResetOtp.updateMany({
            where: {
                id: otpRecord.id,
                verifiedAt: null,
                expiresAt: { gt: now },
                attempts: { lt: 5 },
            },
            data: {
                attempts: { increment: 1 },
            },
        });

        if (attemptUpdate.count !== 1) {
            return NextResponse.json(
                { message: "OTP is invalid, expired, or maximum attempts reached." },
                { status: 400 },
            );
        }

        const updatedOtp = await prisma.passwordResetOtp.findUnique({
            where: { id: otpRecord.id },
        });

        if (!updatedOtp || updatedOtp.verifiedAt) {
            return NextResponse.json(
                { message: "OTP verification failed. Request a new OTP." },
                { status: 400 },
            );
        }

        const isValidOtp = await bcrypt.compare(
            otp,
            updatedOtp.otpHash,
        );

        if (!isValidOtp) {
            const remainingAttempts = Math.max(
                0,
                5 - updatedOtp.attempts,
            );

            return NextResponse.json(
                {
                    message:
                        remainingAttempts > 0
                            ? `Incorrect OTP. ${remainingAttempts} attempt(s) remaining.`
                            : "Maximum OTP attempts reached. Request a new OTP.",
                },
                { status: 400 },
            );
        }

        const resetToken = randomBytes(32).toString("hex");
        const resetTokenHash = await bcrypt.hash(resetToken, 12);

        const resetTokenExpiresAt = new Date(
            Date.now() + 10 * 60 * 1000,
        );

        // Only one concurrent verification can succeed.
        const verificationUpdate = await prisma.passwordResetOtp.updateMany({
            where: {
                id: updatedOtp.id,
                verifiedAt: null,
                expiresAt: { gt: new Date() },
            },
            data: {
                verifiedAt: new Date(),
                resetTokenHash,
                resetTokenExpiresAt,
            },
        });

        if (verificationUpdate.count !== 1) {
            return NextResponse.json(
                { message: "OTP verification failed. Please try again." },
                { status: 400 },
            );
        }

        return NextResponse.json({
            success: true,
            message: "OTP verified successfully.",
            resetToken,
        });
    } catch (error) {
        console.error("Verify password reset OTP error:", error);

        return NextResponse.json(
            { message: "Something went wrong. Please try again." },
            { status: 500 },
        );
    }
}

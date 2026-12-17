
import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { sendPasswordResetOtp } from "@/lib/mailer";

export const runtime = "nodejs";

function maskEmail(email: string) {
    const [name, domain] = email.split("@");

    if (!name || !domain) return email;

    const visible = name.length <= 2 ? name[0] : name.slice(0, 2);
    return `${visible}****@${domain}`;
}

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

        if (
            !["admin", "staff"].includes(accountType) ||
            !username
        ) {
            return NextResponse.json(
                { message: "Please provide valid account details." },
                { status: 400 },
            );
        }

        let accountId = "";
        let email = "";

        if (accountType === "admin") {
            const admin = await prisma.admin.findUnique({
                where: { username },
                select: {
                    id: true,
                    email: true,
                },
            });

            if (!admin) {
                return NextResponse.json(
                    { message: "Account not found. Please check your username." },
                    { status: 404 },
                );
            }

            accountId = admin.id;
            email = admin.email?.trim() || "";
        } else {
            const staffMatches = await prisma.staff.findMany({
                where: { employeeId: username },
                select: {
                    id: true,
                    email: true,
                },
                take: 2,
            });

            if (staffMatches.length > 1) {
                return NextResponse.json(
                    {
                        message:
                            "Multiple accounts match this Employee ID. Please contact your Studio Admin.",
                    },
                    { status: 409 },
                );
            }

            const staff = staffMatches[0];

            if (!staff) {
                return NextResponse.json(
                    { message: "Account not found. Please check your Employee ID." },
                    { status: 404 },
                );
            }

            accountId = staff.id;
            email = staff.email?.trim() || "";
        }

        if (!email) {
            return NextResponse.json(
                {
                    message:
                        "No registered email address is available. Please contact your Studio Admin.",
                },
                { status: 400 },
            );
        }

        const existingOtp = await prisma.passwordResetOtp.findUnique({
            where: {
                accountType_accountId: {
                    accountType,
                    accountId,
                },
            },
            select: {
                createdAt: true,
            },
        });

        if (existingOtp) {
            const secondsSinceLastRequest =
                (Date.now() - existingOtp.createdAt.getTime()) / 1000;

            if (secondsSinceLastRequest < 60) {
                const remaining = Math.ceil(
                    60 - secondsSinceLastRequest,
                );

                return NextResponse.json(
                    {
                        message: `Please wait ${remaining} seconds before requesting another OTP.`,
                    },
                    { status: 429 },
                );
            }
        }

        const otp = randomInt(100000, 1000000).toString();
        const otpHash = await bcrypt.hash(otp, 12);

        const now = new Date();
        const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

        await prisma.passwordResetOtp.upsert({
            where: {
                accountType_accountId: {
                    accountType,
                    accountId,
                },
            },
            create: {
                accountType,
                accountId,
                otpHash,
                expiresAt,
                attempts: 0,
                verifiedAt: null,
                resetTokenHash: null,
                resetTokenExpiresAt: null,
            },
            update: {
                otpHash,
                expiresAt,
                attempts: 0,
                verifiedAt: null,
                resetTokenHash: null,
                resetTokenExpiresAt: null,
                createdAt: now,
            },
        });

        try {
            await sendPasswordResetOtp(email, otp);
        } catch (emailError) {
            console.error("Password reset email failed:", emailError);

            await prisma.passwordResetOtp.deleteMany({
                where: {
                    accountType,
                    accountId,
                },
            });

            return NextResponse.json(
                { message: "Unable to send OTP. Please try again later." },
                { status: 500 },
            );
        }

        return NextResponse.json({
            success: true,
            message: "OTP sent successfully.",
            maskedEmail: maskEmail(email),
        });
    } catch (error) {
        console.error("Send password reset OTP error:", error);

        return NextResponse.json(
            { message: "Something went wrong. Please try again." },
            { status: 500 },
        );
    }
}

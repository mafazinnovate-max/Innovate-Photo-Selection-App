import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

async function getAuthenticatedSuperAdmin() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) return null;

    const session = await verifyAuthToken(token);

    if (!session || session.role !== "superadmin") return null;

    return prisma.superAdmin.findFirst();
}

export async function GET() {
    try {
        const superAdmin = await getAuthenticatedSuperAdmin();

        if (!superAdmin) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const reviews = await prisma.studioReview.findMany({
            orderBy: [
                { createdAt: "desc" },
            ],
            include: {
                studio: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                reviewedBy: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            reviews,
        });
    } catch (error) {
        console.error("Load Super Admin reviews error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to load reviews." },
            { status: 500 }
        );
    }
}

export async function PATCH(request: Request) {
    try {
        const superAdmin = await getAuthenticatedSuperAdmin();

        if (!superAdmin) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const body = await request.json();

        const id = String(body.id ?? "").trim();

        if (!id) {
            return NextResponse.json(
                { success: false, message: "Review ID is required." },
                { status: 400 }
            );
        }

        const existingReview = await prisma.studioReview.findUnique({
            where: { id },
        });

        if (!existingReview) {
            return NextResponse.json(
                { success: false, message: "Review not found." },
                { status: 404 }
            );
        }

        const data: {
            status?: "PENDING" | "APPROVED" | "REJECTED";
            isFeatured?: boolean;
            displayOrder?: number;
            adminNote?: string | null;
            approvedAt?: Date | null;
            reviewedById?: string | null;
        } = {};

        if (body.status !== undefined) {
            const status = String(body.status);

            if (!["PENDING", "APPROVED", "REJECTED"].includes(status)) {
                return NextResponse.json(
                    { success: false, message: "Invalid review status." },
                    { status: 400 }
                );
            }

            data.status = status as "PENDING" | "APPROVED" | "REJECTED";
            data.reviewedById = superAdmin.id;

            if (status === "APPROVED") {
                data.approvedAt = new Date();
            } else {
                data.approvedAt = null;
                data.isFeatured = false;
            }
        }

        if (body.isFeatured !== undefined) {
            if (typeof body.isFeatured !== "boolean") {
                return NextResponse.json(
                    { success: false, message: "Invalid featured value." },
                    { status: 400 }
                );
            }

            if (
                body.isFeatured &&
                (data.status ?? existingReview.status) !== "APPROVED"
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Only approved reviews can be featured.",
                    },
                    { status: 400 }
                );
            }

            data.isFeatured = body.isFeatured;
            data.reviewedById = superAdmin.id;
        }

        if (body.displayOrder !== undefined) {
            const displayOrder = Number(body.displayOrder);

            if (
                !Number.isInteger(displayOrder) ||
                displayOrder < 0
            ) {
                return NextResponse.json(
                    { success: false, message: "Display order must be a non-negative integer." },
                    { status: 400 }
                );
            }

            data.displayOrder = displayOrder;
            data.reviewedById = superAdmin.id;
        }

        if (body.adminNote !== undefined) {
            const adminNote = String(body.adminNote ?? "").trim();

            if (adminNote.length > 2000) {
                return NextResponse.json(
                    { success: false, message: "Admin note cannot exceed 2000 characters." },
                    { status: 400 }
                );
            }

            data.adminNote = adminNote || null;
            data.reviewedById = superAdmin.id;
        }

        if (Object.keys(data).length === 0) {
            return NextResponse.json(
                { success: false, message: "No changes provided." },
                { status: 400 }
            );
        }

        const updatedReview = await prisma.studioReview.update({
            where: { id },
            data,
            include: {
                studio: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                reviewedBy: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            message: "Review updated successfully.",
            review: updatedReview,
        });
    } catch (error) {
        console.error("Update Super Admin review error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to update review." },
            { status: 500 }
        );
    }
}
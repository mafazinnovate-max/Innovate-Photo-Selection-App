import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

export const runtime = "nodejs";

async function getAdminSession() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return {
            error: NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 }
            ),
        };
    }

    try {
        const payload = await verifyAuthToken(token);

        if (
            !payload ||
            payload.role !== "admin" ||
            !payload.adminId ||
            !payload.studioId
        ) {
            return {
                error: NextResponse.json(
                    { success: false, message: "Unauthorized" },
                    { status: 401 }
                ),
            };
        }

        const admin = await prisma.admin.findFirst({
            where: {
                id: payload.adminId,
                studioId: payload.studioId,
                studio: {
                    isActive: true,
                },
            },
            select: {
                id: true,
                studioId: true,
            },
        });

        if (!admin) {
            return {
                error: NextResponse.json(
                    { success: false, message: "Admin or studio is inactive" },
                    { status: 403 }
                ),
            };
        }

        return { admin };
    } catch {
        return {
            error: NextResponse.json(
                { success: false, message: "Invalid session" },
                { status: 401 }
            ),
        };
    }
}

// GET: Fetch this studio's review
export async function GET() {
    try {
        const session = await getAdminSession();

        if ("error" in session) return session.error;

        const review = await prisma.studioReview.findUnique({
            where: {
                studioId: session.admin.studioId,
            },
            select: {
                id: true,
                rating: true,
                review: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                approvedAt: true,
            },
        });

        return NextResponse.json({
            success: true,
            review,
        });
    } catch (error) {
        console.error("Studio review GET error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to load review" },
            { status: 500 }
        );
    }
}

// POST: Create or update this studio's review
export async function POST(request: Request) {
    try {
        const session = await getAdminSession();

        if ("error" in session) return session.error;

        const body = await request.json();

        const rating = Number(body.rating);
        const reviewText =
            typeof body.review === "string" ? body.review.trim() : "";

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return NextResponse.json(
                { success: false, message: "Please select a rating from 1 to 5" },
                { status: 400 }
            );
        }

        if (reviewText.length < 10) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Review must contain at least 10 characters",
                },
                { status: 400 }
            );
        }

        if (reviewText.length > 2000) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Review cannot exceed 2000 characters",
                },
                { status: 400 }
            );
        }

        const savedReview = await prisma.studioReview.upsert({
            where: {
                studioId: session.admin.studioId,
            },
            create: {
                studioId: session.admin.studioId,
                rating,
                review: reviewText,
                status: "PENDING",
            },
            update: {
                rating,
                review: reviewText,
                status: "PENDING",
                approvedAt: null,
                reviewedById: null,
                isFeatured: false,
                adminNote: null,
            },
            select: {
                id: true,
                rating: true,
                review: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                approvedAt: true,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Your review has been submitted for approval",
            review: savedReview,
        });
    } catch (error) {
        console.error("Studio review POST error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to save review" },
            { status: 500 }
        );
    }
}
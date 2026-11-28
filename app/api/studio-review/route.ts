import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

async function authorizeAdminStudio(): Promise<
  { studioId: string } | { response: NextResponse }
> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
      return {
        response: NextResponse.json(
          { success: false, message: "Authentication required." },
          { status: 401 }
        ),
      };
    }

    const session = await verifyAuthToken(token);

    if (
      !session ||
      session.role !== "admin" ||
      !session.adminId ||
      !session.studioId
    ) {
      return {
        response: NextResponse.json(
          { success: false, message: "Unauthorized access." },
          { status: 403 }
        ),
      };
    }

    // Verify that the studio exists and is active.
    const studio = await prisma.studio.findUnique({
      where: {
        id: session.studioId,
      },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!studio || !studio.isActive) {
      return {
        response: NextResponse.json(
          { success: false, message: "Studio is inactive or unavailable." },
          { status: 403 }
        ),
      };
    }

    return {
      studioId: studio.id,
    };
  } catch (error) {
    console.error("Studio review authentication error:", error);

    return {
      response: NextResponse.json(
        { success: false, message: "Authentication failed." },
        { status: 401 }
      ),
    };
  }
}

// --------------------------------------------------
// GET - FETCH CURRENT STUDIO REVIEW
// --------------------------------------------------

export async function GET() {
  try {
    const auth = await authorizeAdminStudio();

    if ("response" in auth) {
      return auth.response;
    }

    const review = await prisma.studioReview.findUnique({
      where: {
        studioId: auth.studioId,
      },
      select: {
        id: true,
        rating: true,
        review: true,
        status: true,
        approvedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      review,
    });
  } catch (error) {
    console.error("Fetch studio review error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch review.",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// POST - CREATE OR UPDATE STUDIO REVIEW
// --------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdminStudio();

    if ("response" in auth) {
      return auth.response;
    }

    // Parse request body safely.
    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request data.",
        },
        { status: 400 }
      );
    }

    const { rating, review: reviewText } = body;

    // Validate rating.
    if (
      typeof rating !== "number" ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Rating must be between 1 and 5.",
        },
        { status: 400 }
      );
    }

    // Validate review text.
    if (typeof reviewText !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Review text is required.",
        },
        { status: 400 }
      );
    }

    const cleanedReview = reviewText.trim();

    if (!cleanedReview) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter your review.",
        },
        { status: 400 }
      );
    }

    if (cleanedReview.length > 5000) {
      return NextResponse.json(
        {
          success: false,
          message: "Review cannot exceed 5000 characters.",
        },
        { status: 400 }
      );
    }

    // Create a new review or update the existing one.
    // studioId always comes from the verified session.

    const savedReview = await prisma.studioReview.upsert({
      where: {
        studioId: auth.studioId,
      },

      create: {
        studioId: auth.studioId,
        rating,
        review: cleanedReview,
        status: "PENDING",
      },

      update: {
        rating,
        review: cleanedReview,

        // Every edit requires fresh Super Admin approval.
        status: "PENDING",
        approvedAt: null,
        reviewedById: null,

        // Previous approval/featured state is invalidated.
        isFeatured: false,
        displayOrder: 0,
        adminNote: null,
      },

      select: {
        id: true,
        rating: true,
        review: true,
        status: true,
        approvedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Review submitted successfully. Waiting for approval.",
        review: savedReview,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Save studio review error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to submit review. Please try again.",
      },
      { status: 500 }
    );
  }
}
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type StaffAuth =
    | { ok: true; staffId: string; studioId: string }
    | { ok: false; response: NextResponse };

/*
 * Staff session check for payslip routes. Same rules as the staff dashboard
 * page: a staff login, with an active employee in an active studio.
 * The staff and studio IDs come from the session, never from the request.
 */
export async function requireStaff(): Promise<StaffAuth> {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    const session = await verifyAuthToken(token);

    if (
        !session ||
        session.role !== "staff" ||
        !session.staffId ||
        !session.studioId
    ) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    const staff = await prisma.staff.findFirst({
        where: {
            id: session.staffId,
            studioId: session.studioId,
            isActive: true,
            studio: { isActive: true },
        },
        select: { id: true },
    });

    if (!staff) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return { ok: true, staffId: session.staffId, studioId: session.studioId };
}

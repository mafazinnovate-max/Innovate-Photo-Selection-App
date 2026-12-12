import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { verifyAuthToken } from "@/lib/auth";

/* Small helpers shared by the payslip API routes. Same auth rules as the existing admin routes. */

export type AdminAuth =
    | { ok: true; studioId: string; adminId: string | null }
    | { ok: false; response: NextResponse };

export async function requireAdmin(): Promise<AdminAuth> {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    const session = await verifyAuthToken(token);

    if (!session || session.role !== "admin" || !session.studioId) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return {
        ok: true,
        studioId: session.studioId,
        adminId: session.adminId ?? null,
    };
}

export async function readJsonObject(
    request: Request,
): Promise<Record<string, unknown> | null> {
    try {
        const body: unknown = await request.json();

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return null;
        }

        return body as Record<string, unknown>;
    } catch {
        return null;
    }
}

export function errorResponse(message: string, status: number, code?: string) {
    return NextResponse.json(code ? { error: message, code } : { error: message }, {
        status,
    });
}

/** Responses that contain bank or PAN details must never be cached. */
export function privateJson(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "private, no-store" },
    });
}
// >>> SAVE THIS FILE AS: app/api/admin/payslips/[id]/publish/route.ts
// >>> (rename it to route.ts in that folder)
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
    toMonthKey,
    validateContent,
    validateNetPayable,
} from "@/lib/payslip/content";
import { loadStudioLogo } from "@/lib/payslip/logo";
import { buildSnapshot } from "@/lib/payslip/snapshot";
import { errorResponse, readJsonObject, requireAdmin } from "@/lib/payslip/api";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/*
 * POST: publish a DRAFT. Freezes studio, employee and payslip details into
 * `snapshot`. After this the row is never edited again.
 * Body (optional): { allowWithoutLogo: true } to publish when the studio logo
 * is configured but could not be loaded.
 */
export async function POST(request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await readJsonObject(request)) ?? {};
    const allowWithoutLogo = body.allowWithoutLogo === true;

    try {
        const draft = await prisma.payslip.findFirst({
            where: { id, studioId: auth.studioId },
            select: {
                id: true,
                month: true,
                versionNo: true,
                status: true,
                content: true,
                netPayable: true,
                updatedAt: true,
                staff: {
                    select: {
                        fullName: true,
                        employeeId: true,
                        designation: true,
                        joiningDate: true,
                    },
                },
                studio: {
                    select: {
                        name: true,
                        address: true,
                        city: true,
                        state: true,
                        email: true,
                        phone: true,
                        logoUrl: true,
                        logoStorageKey: true,
                        logoOptimizedKey: true,
                        logoZoom: true,
                        logoPositionX: true,
                        logoPositionY: true,
                    },
                },
            },
        });

        if (!draft) return errorResponse("Payslip not found.", 404);

        if (draft.status !== "DRAFT") {
            return errorResponse("This payslip is already published.", 409);
        }

        const content = validateContent(draft.content);

        if (!content.ok) {
            return errorResponse(`Please fix the draft before publishing: ${content.error}`, 400);
        }

        const netPayable = validateNetPayable(draft.netPayable.toFixed(2));

        if (!netPayable.ok || Number(netPayable.value) <= 0) {
            return errorResponse("Enter a net payable amount greater than zero before publishing.", 400);
        }

        const logo = await loadStudioLogo(draft.studio);

        if (logo.configured && !logo.dataUri && !allowWithoutLogo) {
            return errorResponse(
                "The studio logo could not be loaded. A published payslip cannot be changed later.",
                422,
                "LOGO_UNAVAILABLE",
            );
        }

        const publishedAt = new Date();

        const snapshot = buildSnapshot({
            monthKey: toMonthKey(draft.month),
            versionNo: draft.versionNo,
            publishedAt,
            studio: draft.studio,
            logoDataUri: logo.dataUri,
            staff: draft.staff,
            content: content.value,
            netPayable: netPayable.value,
        });

        // Only succeeds if the row is still the same unpublished draft we read.
        const published = await prisma.payslip.updateMany({
            where: {
                id: draft.id,
                studioId: auth.studioId,
                status: "DRAFT",
                updatedAt: draft.updatedAt,
            },
            data: {
                status: "PUBLISHED",
                snapshot: snapshot as unknown as Prisma.InputJsonValue,
                publishedAt,
                publishedByAdminId: auth.adminId,
            },
        });

        if (published.count === 0) {
            return errorResponse(
                "This draft was changed while publishing. Please reload and try again.",
                409,
            );
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Publish payslip error:", error);

        return errorResponse("Unable to publish the payslip right now.", 500);
    }
}
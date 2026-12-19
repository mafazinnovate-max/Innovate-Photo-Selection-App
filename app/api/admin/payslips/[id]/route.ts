// >>> SAVE THIS FILE AS: app/api/admin/payslips/[id]/route.ts
// >>> (rename it to route.ts in that folder)
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { amountToWords } from "@/lib/payslip/amount-in-words";
import {
    readStoredContent,
    toMonthKey,
    validateContent,
    validateNetPayable,
} from "@/lib/payslip/content";
import {
    errorResponse,
    privateJson,
    readJsonObject,
    requireAdmin,
} from "@/lib/payslip/api";

type RouteContext = { params: Promise<{ id: string }> };

/* GET: one payslip of the admin's studio, with the other versions of the same month. */
export async function GET(_request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;

    try {
        const payslip = await prisma.payslip.findFirst({
            where: { id, studioId: auth.studioId },
            select: {
                id: true,
                staffId: true,
                month: true,
                versionNo: true,
                status: true,
                content: true,
                netPayable: true,
                publishedAt: true,
                updatedAt: true,
                staff: {
                    select: {
                        fullName: true,
                        employeeId: true,
                        designation: true,
                        joiningDate: true,
                    },
                },
            },
        });

        if (!payslip) return errorResponse("Payslip not found.", 404);

        const versions = await prisma.payslip.findMany({
            where: {
                studioId: auth.studioId,
                staffId: payslip.staffId,
                month: payslip.month,
            },
            orderBy: { versionNo: "desc" },
            select: { id: true, versionNo: true, status: true, publishedAt: true },
        });

        const netPayable = payslip.netPayable.toFixed(2);

        return privateJson({
            payslip: {
                id: payslip.id,
                staffId: payslip.staffId,
                month: toMonthKey(payslip.month),
                versionNo: payslip.versionNo,
                status: payslip.status,
                content: readStoredContent(payslip.content),
                netPayable,
                amountInWords: amountToWords(netPayable),
                publishedAt: payslip.publishedAt?.toISOString() ?? null,
                updatedAt: payslip.updatedAt.toISOString(),
            },
            staff: {
                fullName: payslip.staff.fullName,
                employeeId: payslip.staff.employeeId,
                designation: payslip.staff.designation,
                joiningDate: payslip.staff.joiningDate.toISOString().slice(0, 10),
            },
            versions: versions.map((version) => ({
                id: version.id,
                versionNo: version.versionNo,
                status: version.status,
                publishedAt: version.publishedAt?.toISOString() ?? null,
            })),
        });
    } catch (error) {
        console.error("Read payslip error:", error);

        return errorResponse("Unable to load the payslip.", 500);
    }
}

/* PATCH: edit a DRAFT. Published versions can never be changed. */
export async function PATCH(request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = await readJsonObject(request);

    if (!body) return errorResponse("Invalid request body.", 400);

    const content = validateContent(body.content);
    if (!content.ok) return errorResponse(content.error, 400);

    const netPayable = validateNetPayable(body.netPayable);
    if (!netPayable.ok) return errorResponse(netPayable.error, 400);

    try {
        const updated = await prisma.payslip.updateMany({
            where: { id, studioId: auth.studioId, status: "DRAFT" },
            data: {
                content: content.value as unknown as Prisma.InputJsonValue,
                netPayable: new Prisma.Decimal(netPayable.value),
            },
        });

        if (updated.count === 0) {
            const exists = await prisma.payslip.findFirst({
                where: { id, studioId: auth.studioId },
                select: { id: true },
            });

            return exists
                ? errorResponse(
                      "Published payslips cannot be edited. Create a new version instead.",
                      409,
                  )
                : errorResponse("Payslip not found.", 404);
        }

        const fresh = await prisma.payslip.findFirst({
            where: { id, studioId: auth.studioId },
            select: { updatedAt: true },
        });

        return NextResponse.json({
            success: true,
            updatedAt: fresh?.updatedAt.toISOString() ?? null,
        });
    } catch (error) {
        console.error("Update payslip error:", error);

        return errorResponse("Unable to save the payslip right now.", 500);
    }
}

/* DELETE: discard a DRAFT. Published versions can never be deleted. */
export async function DELETE(_request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;

    try {
        const deleted = await prisma.payslip.deleteMany({
            where: { id, studioId: auth.studioId, status: "DRAFT" },
        });

        if (deleted.count === 0) {
            const exists = await prisma.payslip.findFirst({
                where: { id, studioId: auth.studioId },
                select: { id: true },
            });

            return exists
                ? errorResponse("Published payslips cannot be deleted.", 409)
                : errorResponse("Payslip not found.", 404);
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Delete payslip draft error:", error);

        return errorResponse("Unable to discard the draft right now.", 500);
    }
}
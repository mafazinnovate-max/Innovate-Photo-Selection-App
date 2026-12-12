// >>> SAVE THIS FILE AS: app/api/admin/payslips/[id]/new-version/route.ts
// >>> (rename it to route.ts in that folder)
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { errorResponse, requireAdmin } from "@/lib/payslip/api";

type RouteContext = { params: Promise<{ id: string }> };

/*
 * POST: start a correction. Creates version N+1 as a new DRAFT copied from the
 * latest published version. Earlier published versions are never touched.
 */
export async function POST(_request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;

    try {
        const created = await prisma.$transaction(
            async (tx) => {
                const source = await tx.payslip.findFirst({
                    where: { id, studioId: auth.studioId },
                    select: { staffId: true, month: true },
                });

                if (!source) throw new Error("NOT_FOUND");

                const latest = await tx.payslip.findFirst({
                    where: {
                        studioId: auth.studioId,
                        staffId: source.staffId,
                        month: source.month,
                    },
                    orderBy: { versionNo: "desc" },
                    select: {
                        id: true,
                        versionNo: true,
                        status: true,
                        content: true,
                        netPayable: true,
                    },
                });

                if (!latest) throw new Error("NOT_FOUND");
                if (latest.status === "DRAFT") throw new Error("DRAFT_EXISTS");
                if (latest.id !== id) throw new Error("NOT_LATEST");

                return tx.payslip.create({
                    data: {
                        studioId: auth.studioId,
                        staffId: source.staffId,
                        month: source.month,
                        versionNo: latest.versionNo + 1,
                        status: "DRAFT",
                        content: latest.content as Prisma.InputJsonValue,
                        netPayable: latest.netPayable,
                        createdByAdminId: auth.adminId,
                    },
                    select: { id: true },
                });
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return NextResponse.json({ id: created.id }, { status: 201 });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "NOT_FOUND") {
                return errorResponse("Payslip not found.", 404);
            }

            if (error.message === "DRAFT_EXISTS") {
                return errorResponse("A draft correction already exists for this month.", 409);
            }

            if (error.message === "NOT_LATEST") {
                return errorResponse("Only the latest version can be corrected.", 409);
            }
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            (error.code === "P2002" || error.code === "P2034")
        ) {
            return errorResponse("A correction was just started. Please reload.", 409);
        }

        console.error("New payslip version error:", error);

        return errorResponse("Unable to start a correction right now.", 500);
    }
}
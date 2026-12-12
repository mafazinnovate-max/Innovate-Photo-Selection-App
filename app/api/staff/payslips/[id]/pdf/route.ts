import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/payslip/api";
import { renderPayslipPdf } from "@/lib/payslip/pdf/render";
import {
    payslipFilename,
    pdfResponse,
    readDisposition,
} from "@/lib/payslip/pdf/response";
import { readSnapshot } from "@/lib/payslip/snapshot";
import { requireStaff } from "@/lib/payslip/staff-api";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/*
 * GET ?disposition=inline|attachment
 * Only the signed-in employee's own PUBLISHED payslips. Anything else
 * (drafts, other employees, other studios) returns the same 404.
 */
export async function GET(request: Request, context: RouteContext) {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const disposition = readDisposition(request);

    try {
        const payslip = await prisma.payslip.findFirst({
            where: {
                id,
                staffId: auth.staffId,
                studioId: auth.studioId,
                status: "PUBLISHED",
            },
            select: { snapshot: true },
        });

        if (!payslip) return errorResponse("Payslip not found.", 404);

        const snapshot = readSnapshot(payslip.snapshot);

        if (!snapshot) {
            console.error("Unreadable payslip snapshot:", id);

            return errorResponse("This payslip could not be generated.", 500);
        }

        const pdf = await renderPayslipPdf(snapshot, { draft: false });

        return pdfResponse(pdf, payslipFilename(snapshot, false), disposition);
    } catch (error) {
        console.error("Staff payslip PDF error:", error);

        return errorResponse("Unable to generate the PDF right now.", 500);
    }
}

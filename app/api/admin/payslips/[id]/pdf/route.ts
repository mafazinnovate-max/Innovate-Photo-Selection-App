import { prisma } from "@/lib/prisma";
import { errorResponse, requireAdmin } from "@/lib/payslip/api";
import { readStoredContent, toMonthKey } from "@/lib/payslip/content";
import { loadStudioLogo } from "@/lib/payslip/logo";
import { renderPayslipPdf } from "@/lib/payslip/pdf/render";
import {
    payslipFilename,
    pdfResponse,
    readDisposition,
} from "@/lib/payslip/pdf/response";
import { buildSnapshot, readSnapshot } from "@/lib/payslip/snapshot";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/*
 * GET ?disposition=inline|attachment
 * Draws the PDF on request and streams it. Nothing is stored.
 * - PUBLISHED: built only from the frozen snapshot.
 * - DRAFT: built from the saved draft and current studio/employee details,
 *   with a DRAFT watermark.
 */
export async function GET(request: Request, context: RouteContext) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const disposition = readDisposition(request);

    try {
        const payslip = await prisma.payslip.findFirst({
            where: { id, studioId: auth.studioId },
            select: {
                month: true,
                versionNo: true,
                status: true,
                content: true,
                netPayable: true,
                snapshot: true,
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

        if (!payslip) return errorResponse("Payslip not found.", 404);

        if (payslip.status === "PUBLISHED") {
            const snapshot = readSnapshot(payslip.snapshot);

            if (!snapshot) {
                console.error("Unreadable payslip snapshot:", id);

                return errorResponse("This payslip could not be generated.", 500);
            }

            const pdf = await renderPayslipPdf(snapshot, { draft: false });

            return pdfResponse(pdf, payslipFilename(snapshot, false), disposition);
        }

        const logo = await loadStudioLogo(payslip.studio);

        const snapshot = buildSnapshot({
            monthKey: toMonthKey(payslip.month),
            versionNo: payslip.versionNo,
            publishedAt: new Date(),
            studio: payslip.studio,
            logoDataUri: logo.dataUri,
            staff: payslip.staff,
            content: readStoredContent(payslip.content),
            netPayable: payslip.netPayable.toFixed(2),
        });

        const pdf = await renderPayslipPdf(snapshot, { draft: true });

        return pdfResponse(pdf, payslipFilename(snapshot, true), disposition);
    } catch (error) {
        console.error("Admin payslip PDF error:", error);

        return errorResponse("Unable to generate the PDF right now.", 500);
    }
}

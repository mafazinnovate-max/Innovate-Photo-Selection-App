
import { prisma } from "@/lib/prisma";
import { parseMonthKey, readStoredContent } from "@/lib/payslip/content";
import {
    errorResponse,
    privateJson,
    requireAdmin,
} from "@/lib/payslip/api";

/*
 * GET ?staffId=&month=YYYY-MM
 * Suggestions for a new payslip:
 * employee basics and details carried over from this employee's
 * previous payslip. Nothing is written.
 */
export async function GET(request: Request) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const staffId = url.searchParams.get("staffId") ?? "";
    const monthParam = url.searchParams.get("month");

    if (!staffId || !monthParam || !parseMonthKey(monthParam)) {
        return errorResponse("Employee and a valid month are required.", 400);
    }

    try {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, studioId: auth.studioId },
            select: {
                id: true,
                fullName: true,
                employeeId: true,
                designation: true,
                joiningDate: true,
            },
        });

        if (!staff) return errorResponse("Employee not found.", 404);

        // Only this employee's payslips in this studio.
        // Prefer the latest published payslip.
        const previousWhere = {
            staffId: staff.id,
            studioId: auth.studioId,
        };

        const order = [
            { month: "desc" as const },
            { versionNo: "desc" as const },
        ];

        const previous =
            (await prisma.payslip.findFirst({
                where: { ...previousWhere, status: "PUBLISHED" },
                orderBy: order,
                select: { content: true },
            })) ??
            (await prisma.payslip.findFirst({
                where: previousWhere,
                orderBy: order,
                select: { content: true },
            }));

        const stored = previous
            ? readStoredContent(previous.content)
            : null;

        return privateJson({
            staff: {
                id: staff.id,
                fullName: staff.fullName,
                employeeId: staff.employeeId,
                designation: staff.designation,
                joiningDate: staff.joiningDate.toISOString().slice(0, 10),
            },
            carryOver: {
                department: stored?.department ?? "",
                workLocation: stored?.workLocation ?? "",
                bankName: stored?.bankName ?? "",
                accountNumber: stored?.accountNumber ?? "",
                panNumber: stored?.panNumber ?? "",
                maskAccountNumber: stored?.maskAccountNumber ?? true,
                maskPanNumber: stored?.maskPanNumber ?? true,
            },
            hasPreviousPayslip: Boolean(previous),
        });
    } catch (error) {
        console.error("Payslip prefill error:", error);

        return errorResponse("Unable to load suggestions.", 500);
    }
}

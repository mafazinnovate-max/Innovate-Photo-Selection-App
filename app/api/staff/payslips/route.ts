import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { toMonthKey } from "@/lib/payslip/content";
import { errorResponse } from "@/lib/payslip/api";
import { requireStaff } from "@/lib/payslip/staff-api";

/* GET: the signed-in employee's own PUBLISHED payslips (all versions). Drafts are never returned. */
export async function GET() {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;

    try {
        const rows = await prisma.payslip.findMany({
            where: {
                staffId: auth.staffId,
                studioId: auth.studioId,
                status: "PUBLISHED",
            },
            orderBy: [{ month: "desc" }, { versionNo: "desc" }],
            take: 240,
            select: {
                id: true,
                month: true,
                versionNo: true,
                publishedAt: true,
                netPayable: true,
            },
        });

        const seenMonths = new Set<string>();

        const payslips = rows.map((row) => {
            const month = toMonthKey(row.month);
            const isLatest = !seenMonths.has(month); // rows are newest version first

            seenMonths.add(month);

            return {
                id: row.id,
                month,
                versionNo: row.versionNo,
                publishedAt: row.publishedAt?.toISOString() ?? null,
                netPayable: row.netPayable.toFixed(2),
                isLatest,
            };
        });

        return NextResponse.json(
            { payslips },
            { headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        console.error("Staff payslips list error:", error);

        return errorResponse("Unable to load payslips.", 500);
    }
}

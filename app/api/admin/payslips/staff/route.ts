// >>> SAVE THIS FILE AS: app/api/admin/payslips/staff/route.ts
// >>> (rename it to route.ts in that folder)
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { errorResponse, requireAdmin } from "@/lib/payslip/api";

/* GET: employees of the admin's studio (inactive included, like payroll). */
export async function GET() {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    try {
        const staff = await prisma.staff.findMany({
            where: { studioId: auth.studioId },
            orderBy: [{ employeeId: "asc" }, { id: "asc" }],
            select: {
                id: true,
                employeeId: true,
                fullName: true,
                designation: true,
                isActive: true,
            },
        });

        return NextResponse.json({ staff });
    } catch (error) {
        console.error("List payslip staff error:", error);

        return errorResponse("Unable to load employees.", 500);
    }
}
// >>> SAVE THIS FILE AS: app/api/admin/payslips/route.ts
// >>> (rename it to route.ts in that folder)
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
    currentMonthKeyIST,
    parseMonthKey,
    toMonthKey,
    validateContent,
    validateNetPayable,
} from "@/lib/payslip/content";
import { errorResponse, readJsonObject, requireAdmin } from "@/lib/payslip/api";

type PayslipStatus = "DRAFT" | "PUBLISHED";

const PAGE_SIZE = 10;

/* GET: one page (?page=1) of payslips of the admin's own studio for one month (or one employee). */

/* GET: filtered, sorted and paginated payslips for the admin's own studio. */
export async function GET(request: Request) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const monthParam = url.searchParams.get("month");
    const staffIdParam = url.searchParams.get("staffId");
    const search = (url.searchParams.get("search") ?? "").trim();
    const statusParam = url.searchParams.get("status") ?? "ALL";
    const sortParam = url.searchParams.get("sort") ?? "publishedAt";
    const orderParam = url.searchParams.get("order") ?? "desc";

    const monthStart = monthParam ? parseMonthKey(monthParam) : null;

    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(
    url.searchParams.get("pageSize") ?? String(PAGE_SIZE),
);

    if (!Number.isInteger(page) || page < 1 || page > 100_000) {
        return errorResponse("A valid page number is required.", 400);
    }

    if (![10, 20, 50, 100].includes(pageSize)) {
        return errorResponse("Invalid page size.", 400);
    }

    if (monthParam && !monthStart) {
        return errorResponse("A valid month in YYYY-MM format is required.", 400);
    }

    if (!monthStart && !staffIdParam) {
        return errorResponse("A month or an employee is required.", 400);
    }

    if (search.length > 100) {
        return errorResponse("Search text is too long.", 400);
    }

    if (!["ALL", "DRAFT", "PUBLISHED"].includes(statusParam)) {
        return errorResponse("Invalid payslip status.", 400);
    }

    const allowedSorts = [
        "publishedAt",
        "updatedAt",
        "employeeName",
        "netPayable",
    ];

    if (!allowedSorts.includes(sortParam)) {
        return errorResponse("Invalid sorting option.", 400);
    }

    if (!["asc", "desc"].includes(orderParam)) {
        return errorResponse("Invalid sorting order.", 400);
    }

    const direction = orderParam as Prisma.SortOrder;

    try {
        const where: Prisma.PayslipWhereInput = {
            studioId: auth.studioId,

            ...(monthStart ? { month: monthStart } : {}),

            ...(staffIdParam ? { staffId: staffIdParam } : {}),

            ...(statusParam !== "ALL"
                ? { status: statusParam as PayslipStatus }
                : {}),

            ...(search
                ? {
                      staff: {
                          is: {
                              OR: [
                                  {
                                      fullName: {
                                          contains: search,
                                          mode: "insensitive",
                                      },
                                  },
                                  {
                                      employeeId: {
                                          contains: search,
                                          mode: "insensitive",
                                      },
                                  },
                              ],
                          },
                      },
                  }
                : {}),
        };

        let orderBy: Prisma.PayslipOrderByWithRelationInput[];

        switch (sortParam) {
            case "updatedAt":
                orderBy = [
                    { updatedAt: direction },
                    { id: "desc" },
                ];
                break;

            case "employeeName":
                orderBy = [
                    { staff: { fullName: direction } },
                    { id: "desc" },
                ];
                break;

            case "netPayable":
                orderBy = [
                    { netPayable: direction },
                    { updatedAt: "desc" },
                ];
                break;

            case "publishedAt":
            default:
                orderBy = [
                    {
                        publishedAt: {
                            sort: direction,
                            nulls: "last",
                        },
                    },
                    { updatedAt: "desc" },
                    { id: "desc" },
                ];
                break;
        }

        const total = await prisma.payslip.count({ where });

        const rows = await prisma.payslip.findMany({
            where,
            orderBy,
            skip: (page - 1) * pageSize,
            take: pageSize,
            select: {
                id: true,
                staffId: true,
                month: true,
                versionNo: true,
                status: true,
                netPayable: true,
                publishedAt: true,
                updatedAt: true,
                staff: {
                    select: {
                        fullName: true,
                        employeeId: true,
                    },
                },
            },
        });

        return NextResponse.json({
            total,
            page,
            pageSize,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
            payslips: rows.map((row) => ({
                id: row.id,
                staffId: row.staffId,
                staffName: row.staff.fullName,
                employeeId: row.staff.employeeId,
                month: toMonthKey(row.month),
                versionNo: row.versionNo,
                status: row.status,
                netPayable: row.netPayable.toFixed(2),
                publishedAt: row.publishedAt?.toISOString() ?? null,
                updatedAt: row.updatedAt.toISOString(),
            })),
        });
    } catch (error) {
        console.error("List payslips error:", error);

        return errorResponse("Unable to load payslips.", 500);
    }
}


/* POST: create the first draft (version 1) for one employee and one month. */
export async function POST(request: Request) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const body = await readJsonObject(request);

    if (!body) return errorResponse("Invalid request body.", 400);

    const monthStart = parseMonthKey(body.month);

    if (!monthStart) {
        return errorResponse("A valid month in YYYY-MM format is required.", 400);
    }

    if (toMonthKey(monthStart) > currentMonthKeyIST()) {
        return errorResponse("A payslip cannot be created for a future month.", 400);
    }

    const staffId = typeof body.staffId === "string" ? body.staffId : "";

    if (!staffId) return errorResponse("Employee is required.", 400);

    const content = validateContent(body.content);
    if (!content.ok) return errorResponse(content.error, 400);

    const netPayable = validateNetPayable(body.netPayable);
    if (!netPayable.ok) return errorResponse(netPayable.error, 400);

    try {
        // The employee must belong to this admin's studio.
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, studioId: auth.studioId },
            select: { id: true },
        });

        if (!staff) return errorResponse("Employee not found.", 404);

        const created = await prisma.$transaction(
            async (tx) => {
                const existing = await tx.payslip.findFirst({
                    where: { staffId: staff.id, month: monthStart },
                    select: { id: true },
                });

                if (existing) throw new Error("PAYSLIP_EXISTS");

                return tx.payslip.create({
                    data: {
                        studioId: auth.studioId,
                        staffId: staff.id,
                        month: monthStart,
                        versionNo: 1,
                        status: "DRAFT",
                        content: content.value as unknown as Prisma.InputJsonValue,
                        netPayable: new Prisma.Decimal(netPayable.value),
                        createdByAdminId: auth.adminId,
                    },
                    select: { id: true },
                });
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return NextResponse.json({ id: created.id }, { status: 201 });
    } catch (error) {
        if (error instanceof Error && error.message === "PAYSLIP_EXISTS") {
            return errorResponse(
                "A payslip already exists for this employee and month. Open it instead.",
                409,
            );
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            (error.code === "P2002" || error.code === "P2034")
        ) {
            return errorResponse("This payslip was just created. Please reload.", 409);
        }

        console.error("Create payslip error:", error);

        return errorResponse("Unable to save the payslip right now.", 500);
    }
}
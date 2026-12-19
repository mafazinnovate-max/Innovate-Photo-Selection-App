import type { PayslipSnapshot } from "../snapshot";

export type Disposition = "inline" | "attachment";

export function readDisposition(request: Request): Disposition {
    return new URL(request.url).searchParams.get("disposition") === "attachment"
        ? "attachment"
        : "inline";
}

export function payslipFilename(snapshot: PayslipSnapshot, draft: boolean): string {
    const safe = `${draft ? "DRAFT_" : ""}Payslip_${snapshot.employee.employeeId}_${snapshot.month}_v${snapshot.versionNo}`
        .replace(/[^A-Za-z0-9._-]/g, "_");

    return `${safe}.pdf`;
}

export function pdfResponse(pdf: Buffer, filename: string, disposition: Disposition) {
    return new Response(new Uint8Array(pdf), {
        status: 200,
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `${disposition}; filename="${filename}"`,
            "Content-Length": String(pdf.length),
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}

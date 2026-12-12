import "server-only";

import { renderToBuffer } from "@react-pdf/renderer";

import type { PayslipSnapshot } from "../snapshot";
import PayslipDocument from "./PayslipDocument";

/** Draws the payslip in memory. Nothing is written to disk, R2 or the database. */
export async function renderPayslipPdf(
    snapshot: PayslipSnapshot,
    options: { draft: boolean },
): Promise<Buffer> {
    return renderToBuffer(<PayslipDocument snapshot={snapshot} draft={options.draft} />);
}

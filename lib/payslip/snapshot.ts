import { amountToWords } from "./amount-in-words";
import {
    parseMonthKey,
    readStoredContent,
    validateNetPayable,
    type PayslipContent,
} from "./content";

/*
 * The frozen copy stored when a payslip is published. A published PDF is built
 * only from this object, so it never changes when staff or studio details do.
 */

export type PayslipSnapshot = {
    schemaVersion: 1;
    month: string; // YYYY-MM
    versionNo: number;
    publishedAt: string; // ISO
    studio: {
        name: string;
        address: string | null;
        city: string | null;
        state: string | null;
        email: string | null;
        phone: string | null;
        logoDataUri: string | null;
    };
    employee: {
        fullName: string;
        employeeId: string;
        designation: string;
        joiningDate: string; // YYYY-MM-DD
    };
    content: PayslipContent;
    netPayable: string; // "12345.00"
    amountInWords: string;
};

export function buildSnapshot(input: {
    monthKey: string;
    versionNo: number;
    publishedAt: Date;
    studio: {
        name: string;
        address: string | null;
        city: string | null;
        state: string | null;
        email: string | null;
        phone: string | null;
    };
    logoDataUri: string | null;
    staff: {
        fullName: string;
        employeeId: string;
        designation: string;
        joiningDate: Date;
    };
    content: PayslipContent;
    netPayable: string;
}): PayslipSnapshot {
    return {
        schemaVersion: 1,
        month: input.monthKey,
        versionNo: input.versionNo,
        publishedAt: input.publishedAt.toISOString(),
        studio: {
            name: input.studio.name,
            address: input.studio.address,
            city: input.studio.city,
            state: input.studio.state,
            email: input.studio.email,
            phone: input.studio.phone,
            logoDataUri: input.logoDataUri,
        },
        employee: {
            fullName: input.staff.fullName,
            employeeId: input.staff.employeeId,
            designation: input.staff.designation,
            joiningDate: input.staff.joiningDate.toISOString().slice(0, 10),
        },
        content: input.content,
        netPayable: input.netPayable,
        amountInWords: amountToWords(input.netPayable),
    };
}

const isText = (value: unknown): value is string => typeof value === "string";
const textOrNull = (value: unknown) => (isText(value) ? value : null);

/** Reads a stored snapshot. Returns null if it is missing or not a version-1 snapshot. */
export function readSnapshot(value: unknown): PayslipSnapshot | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;

    const data = value as Record<string, unknown>;

    if (data.schemaVersion !== 1) return null;

    const studio = data.studio as Record<string, unknown> | undefined;
    const employee = data.employee as Record<string, unknown> | undefined;

    if (!studio || !employee) return null;

    const net = validateNetPayable(data.netPayable);

    if (
        !isText(data.month) ||
        !parseMonthKey(data.month) ||
        typeof data.versionNo !== "number" ||
        !isText(data.publishedAt) ||
        !isText(studio.name) ||
        !isText(employee.fullName) ||
        !isText(employee.employeeId) ||
        !isText(employee.designation) ||
        !isText(employee.joiningDate) ||
        !isText(data.amountInWords) ||
        !net.ok
    ) {
        return null;
    }

    return {
        schemaVersion: 1,
        month: data.month,
        versionNo: data.versionNo,
        publishedAt: data.publishedAt,
        studio: {
            name: studio.name,
            address: textOrNull(studio.address),
            city: textOrNull(studio.city),
            state: textOrNull(studio.state),
            email: textOrNull(studio.email),
            phone: textOrNull(studio.phone),
            logoDataUri:
                isText(studio.logoDataUri) &&
                studio.logoDataUri.startsWith("data:image/png;base64,")
                    ? studio.logoDataUri
                    : null,
        },
        employee: {
            fullName: employee.fullName,
            employeeId: employee.employeeId,
            designation: employee.designation,
            joiningDate: employee.joiningDate,
        },
        content: readStoredContent(data.content),
        netPayable: net.value,
        amountInWords: data.amountInWords,
    };
}

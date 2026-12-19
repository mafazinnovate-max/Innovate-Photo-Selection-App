
/*
 * Shape and validation of the editable part of a payslip.
 * Pure module (no server imports): used by API routes and the admin UI.
 */

export type PayslipContent = {
    department: string;
    workLocation: string;
    bankName: string;
    accountNumber: string;
    panNumber: string;
    // Display choices for the PDF only; the numbers above are always stored in full.
    maskAccountNumber: boolean;
    maskPanNumber: boolean;
};

export const EMPTY_CONTENT: PayslipContent = {
    department: "",
    workLocation: "",
    bankName: "",
    accountNumber: "",
    panNumber: "",
    maskAccountNumber: true,
    maskPanNumber: true,
};

export type Result<T> =
    | { ok: true; value: T }
    | { ok: false; error: string };

/* ---------- months ---------- */

/** "2026-03" -> first day of that month at UTC midnight (same as MonthlyPayroll). */
export function parseMonthKey(value: unknown): Date | null {
    if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) return null;

    const [year, month] = value.split("-").map(Number);

    if (month < 1 || month > 12 || year < 2000 || year > 2100) return null;

    return new Date(Date.UTC(year, month - 1, 1));
}

export function toMonthKey(date: Date): string {
    return date.toISOString().slice(0, 7);
}

export function currentMonthKeyIST(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value ?? "1970";
    const month = parts.find((part) => part.type === "month")?.value ?? "01";

    return `${year}-${month}`;
}

export function previousMonthKey(key: string): string {
    const start = parseMonthKey(key);

    if (!start) return key;

    return toMonthKey(
        new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1)),
    );
}

export function monthLabel(key: string): string {
    const start = parseMonthKey(key);

    if (!start) return key;

    return start.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}

/* ---------- content ---------- */

function readText(value: unknown, max: number, label: string): Result<string> {
    if (value === undefined || value === null) {
        return { ok: true, value: "" };
    }

    if (typeof value !== "string") {
        return { ok: false, error: `${label} must be text.` };
    }

    const text = value.trim().replace(/\s+/g, " ");

    if (text.length > max) {
        return {
            ok: false,
            error: `${label} must be at most ${max} characters.`,
        };
    }

    return { ok: true, value: text };
}

export function validateContent(input: unknown): Result<PayslipContent> {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return { ok: false, error: "Payslip details are missing." };
    }

    const data = input as Record<string, unknown>;

    const department = readText(data.department, 80, "Department");
    if (!department.ok) return department;

    const workLocation = readText(data.workLocation, 80, "Location");
    if (!workLocation.ok) return workLocation;

    const bankName = readText(data.bankName, 80, "Bank name");
    if (!bankName.ok) return bankName;

    const accountRaw = readText(data.accountNumber, 40, "Account number");
    if (!accountRaw.ok) return accountRaw;

    const accountNumber = accountRaw.value.replace(/\s+/g, "");

    if (accountNumber && !/^\d{5,20}$/.test(accountNumber)) {
        return {
            ok: false,
            error: "Account number must contain 5 to 20 digits.",
        };
    }

    const panRaw = readText(data.panNumber, 20, "PAN number");
    if (!panRaw.ok) return panRaw;

    const panNumber = panRaw.value.replace(/\s+/g, "").toUpperCase();

    if (panNumber && !/^[A-Z]{5}\d{4}[A-Z]$/.test(panNumber)) {
        return {
            ok: false,
            error: "PAN must look like ABCDE1234F.",
        };
    }

    // Missing means masked, so payslips saved before this option stay masked.
    const { maskAccountNumber = true, maskPanNumber = true } = data;

    if (typeof maskAccountNumber !== "boolean" || typeof maskPanNumber !== "boolean") {
        return { ok: false, error: "Masking choices must be true or false." };
    }

    return {
        ok: true,
        value: {
            department: department.value,
            workLocation: workLocation.value,
            bankName: bankName.value,
            accountNumber,
            panNumber,
            maskAccountNumber,
            maskPanNumber,
        },
    };
}

/** Returns the amount as a normalized "1234.50" string. */
export function validateNetPayable(input: unknown): Result<string> {
    const text =
        typeof input === "number"
            ? String(input)
            : typeof input === "string"
              ? input.trim()
              : "";

    if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) {
        return {
            ok: false,
            error: "Net payable must be an amount up to 999,999,999.99 with at most 2 decimals.",
        };
    }

    const [whole, fraction = ""] = text.split(".");

    return {
        ok: true,
        value: `${whole.replace(/^0+(?=\d)/, "")}.${(fraction + "00").slice(0, 2)}`,
    };
}

/** Lenient read of stored JSON: missing or malformed parts fall back to blanks. */
export function readStoredContent(value: unknown): PayslipContent {
    const parsed = validateContent(value);

    if (parsed.ok) return parsed.value;

    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return EMPTY_CONTENT;
    }

    const data = value as Record<string, unknown>;
    const text = (item: unknown) => (typeof item === "string" ? item : "");

    return {
        department: text(data.department),
        workLocation: text(data.workLocation),
        bankName: text(data.bankName),
        accountNumber: text(data.accountNumber),
        panNumber: text(data.panNumber),
        maskAccountNumber: data.maskAccountNumber !== false,
        maskPanNumber: data.maskPanNumber !== false,
    };
}

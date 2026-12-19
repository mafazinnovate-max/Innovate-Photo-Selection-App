/*
 * Masks an account number or PAN for the PDF: everything except the last
 * 4 characters is replaced by "X". Short values are fully masked.
 */
export function maskTail(value: string): string {
    const clean = value.replace(/\s+/g, "");

    if (!clean) return "";

    if (clean.length <= 4) return "X".repeat(clean.length);

    return "X".repeat(clean.length - 4) + clean.slice(-4);
}

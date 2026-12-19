/*
 * Amount in words using the Indian numbering system (thousand, lakh, crore).
 * Pure functions: safe to import from both server and client code.
 */

const ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
];

const TENS = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
];

function belowHundred(n: number): string {
    if (n < 20) return ONES[n];

    const tens = TENS[Math.floor(n / 10)];
    const ones = ONES[n % 10];

    return ones ? `${tens}-${ones}` : tens;
}

function belowThousand(n: number): string {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    const parts: string[] = [];

    if (hundreds) parts.push(`${ONES[hundreds]} Hundred`);
    if (rest) parts.push(belowHundred(rest));

    return parts.join(" ");
}

function wholeNumberToWords(n: number): string {
    if (n === 0) return "Zero";

    const crore = Math.floor(n / 10_000_000);
    const lakh = Math.floor((n % 10_000_000) / 100_000);
    const thousand = Math.floor((n % 100_000) / 1_000);
    const rest = n % 1_000;

    const parts: string[] = [];

    if (crore) parts.push(`${wholeNumberToWords(crore)} Crore`);
    if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
    if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
    if (rest) parts.push(belowThousand(rest));

    return parts.join(" ");
}

/**
 * Converts an amount such as "12345.50" to
 * "Rupees Twelve Thousand Three Hundred Forty-Five and Fifty Paise Only".
 * Throws for anything that is not a non-negative amount with up to 2 decimals.
 */
export function amountToWords(amount: string | number): string {
    const text = String(amount).trim();

    if (!/^\d{1,15}(\.\d{1,2})?$/.test(text)) {
        throw new Error("Invalid amount");
    }

    const [wholePart, fraction = ""] = text.split(".");
    const rupees = Number(wholePart);
    const paise = Number((fraction + "00").slice(0, 2));

    let words = `Rupees ${wholeNumberToWords(rupees)}`;

    if (paise > 0) {
        words += ` and ${belowHundred(paise)} Paise`;
    }

    return `${words} Only`;
}

import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import { monthLabel } from "../content";
import { maskTail } from "../mask";
import type { PayslipSnapshot } from "../snapshot";
import { NOTO_SANS_BOLD_BASE64, NOTO_SANS_REGULAR_BASE64 } from "./noto-sans-subset";

/* The PDF is drawn only from a snapshot-shaped object, so a published payslip always looks the same. */

let fontsReady = false;

function registerFonts() {
    if (fontsReady) return;

    Font.register({
        family: "NotoSans",
        fonts: [
            { src: `data:font/ttf;base64,${NOTO_SANS_REGULAR_BASE64}`, fontWeight: 400 },
            { src: `data:font/ttf;base64,${NOTO_SANS_BOLD_BASE64}`, fontWeight: 700 },
        ],
    });

    // Never hyphenate names or amounts.
    Font.registerHyphenationCallback((word) => [word]);

    fontsReady = true;
}

const INK = "#111827";
const MUTED = "#6b7280";
const LINE = "#d1d5db";
const SOFT = "#f3f4f6";

const s = StyleSheet.create({
    page: {
        fontFamily: "NotoSans",
        fontSize: 10,
        color: INK,
        paddingTop: 36,
        paddingBottom: 56,
        paddingHorizontal: 40,
    },
    watermark: {
        position: "absolute",
        top: 340,
        left: 70,
        fontSize: 78,
        fontWeight: 700,
        color: "#eceff3",
        transform: "rotate(-32deg)",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingBottom: 14,
        borderBottomWidth: 1.5,
        borderBottomColor: INK,
    },
    logo: { width: 58, height: 58 },
    studioName: { fontSize: 17, fontWeight: 700 },
    address: { marginTop: 3, fontSize: 8, color: MUTED, lineHeight: 1.4 },
    titleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
        marginTop: 18,
    },
    title: { fontSize: 20, fontWeight: 700, letterSpacing: 1 },
    period: { fontSize: 12, fontWeight: 700 },
    revised: { marginTop: 4, fontSize: 9, color: MUTED },
    section: { marginTop: 18 },
    sectionTitle: {
        fontSize: 9,
        fontWeight: 700,
        color: MUTED,
        paddingBottom: 5,
        borderBottomWidth: 0.75,
        borderBottomColor: LINE,
    },
    grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
    cell: { width: "50%", paddingVertical: 5, paddingRight: 10 },
    label: { fontSize: 8.5, color: MUTED },
    value: { marginTop: 1.5, fontSize: 10.5, fontWeight: 700 },
    net: {
        marginTop: 22,
        padding: 14,
        backgroundColor: SOFT,
        borderRadius: 6,
    },
    netRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    netLabel: { fontSize: 11, fontWeight: 700 },
    netAmount: { fontSize: 20, fontWeight: 700 },
    words: { marginTop: 8, fontSize: 9.5, color: INK, lineHeight: 1.4 },
    footer: {
        position: "absolute",
        left: 40,
        right: 40,
        bottom: 26,
        borderTopWidth: 0.75,
        borderTopColor: LINE,
        paddingTop: 8,
        fontSize: 8,
        color: MUTED,
        textAlign: "center",
    },
});

function formatAmount(value: string) {
    return new Intl.NumberFormat("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(value));
}

function formatDate(iso: string, withTime = false) {
    const date = iso.length === 10
        ? new Date(`${iso}T00:00:00.000Z`)
        : new Date(iso);

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: iso.length === 10 ? "UTC" : "Asia/Kolkata",
        ...(withTime ? {} : {}),
    });
}

function Item({ label, value }: { label: string; value: string }) {
    return (
        <View style={s.cell}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.value}>{value || "-"}</Text>
        </View>
    );
}

export default function PayslipDocument({
    snapshot,
    draft,
}: {
    snapshot: PayslipSnapshot;
    draft: boolean;
}) {
    registerFonts();

    const { studio, employee, content } = snapshot;

    const address = [studio.address, studio.city, studio.state]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(", ");

    const contact = [
        studio.email && `Email: ${studio.email}`,
        studio.phone && `Phone: ${studio.phone}`,
    ]
        .filter(Boolean)
        .join("   |   ");

    return (
        <Document
            title={`Payslip ${employee.employeeId} ${snapshot.month}`}
            author={studio.name}
            creator={studio.name}
            producer={studio.name}
        >
            <Page size="A4" style={s.page}>
                {draft && (
                    <Text style={s.watermark} fixed>
                        DRAFT
                    </Text>
                )}

                <View style={s.header}>
                    {studio.logoDataUri && (
                        <Image src={studio.logoDataUri} style={s.logo} />
                    )}

                    <View style={{ flex: 1 }}>
                        <Text style={s.studioName}>{studio.name}</Text>

                        {address ? (
                            <Text style={s.address}>{address}</Text>
                        ) : null}

                        {contact ? (
                            <Text style={s.address}>{contact}</Text>
                        ) : null}
                    </View>
                </View>

                <View style={s.titleRow}>
                    <Text style={s.title}>PAYSLIP</Text>
                    <Text style={s.period}>
                        {monthLabel(snapshot.month)}
                    </Text>
                </View>

                {(snapshot.versionNo > 1 || draft) && (
                    <Text style={s.revised}>
                        {draft
                            ? "Draft preview - not yet published"
                            : `Revised payslip - version ${snapshot.versionNo}`}
                    </Text>
                )}

                <View style={s.section}>
                    <Text style={s.sectionTitle}>EMPLOYEE DETAILS</Text>

                    <View style={s.grid}>
                        <Item label="Employee name" value={employee.fullName} />
                        <Item label="Employee ID" value={employee.employeeId} />
                        <Item label="Designation" value={employee.designation} />
                        <Item
                            label="Date of joining"
                            value={formatDate(employee.joiningDate)}
                        />
                        <Item label="Department" value={content.department} />
                        <Item label="Location" value={content.workLocation} />
                        <Item label="Bank name" value={content.bankName} />
                        <Item
                            label="Account number"
                            value={content.maskAccountNumber ? maskTail(content.accountNumber) : content.accountNumber}
                        />
                        <Item
                            label="PAN"
                            value={content.maskPanNumber ? maskTail(content.panNumber) : content.panNumber}
                        />
                    </View>
                </View>

                <View style={s.net} wrap={false}>
                    <View style={s.netRow}>
                        <Text style={s.netLabel}>Net payable</Text>

                        <Text style={s.netAmount}>
                            {`\u20b9 ${formatAmount(snapshot.netPayable)}`}
                        </Text>
                    </View>

                    <Text style={s.words}>
                        {snapshot.amountInWords}
                    </Text>
                </View>

                <Text style={s.footer} fixed>
                    {draft
                        ? "Draft preview. This document is not a published payslip."
                        : `This is a computer-generated payslip and does not require a signature. Published on ${formatDate(snapshot.publishedAt)}.`}
                </Text>
            </Page>
        </Document>
    );
}

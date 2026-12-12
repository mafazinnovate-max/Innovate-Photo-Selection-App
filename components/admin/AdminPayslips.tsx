
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";

import { amountToWords } from "@/lib/payslip/amount-in-words";
import {
    currentMonthKeyIST,
    monthLabel,
    previousMonthKey,
    type PayslipContent,
} from "@/lib/payslip/content";

import ConfirmDialog from "./ConfirmDialog";

type Status = "DRAFT" | "PUBLISHED";

type StaffOption = {
    id: string;
    employeeId: string;
    fullName: string;
    designation: string;
    isActive: boolean;
};

type PayslipRow = {
    id: string;
    staffId: string;
    staffName: string;
    employeeId: string;
    month: string;
    versionNo: number;
    status: Status;
    netPayable: string;
    publishedAt: string | null;
    updatedAt: string;
};

type VersionRow = {
    id: string;
    versionNo: number;
    status: Status;
    publishedAt: string | null;
};

type FormState = {
    department: string;
    workLocation: string;
    bankName: string;
    accountNumber: string;
    panNumber: string;
    maskAccountNumber: boolean;
    maskPanNumber: boolean;
    netPayable: string;
};

type EditorState = {
    id: string | null;
    staffId: string;
    staffName: string;
    employeeId: string;
    designation: string;
    joiningDate: string;
    month: string;
    versionNo: number;
    status: Status | null;
    form: FormState;
    savedForm: string;
    versions: VersionRow[];
};

type ConfirmKind =
    | "publish"
    | "publish-no-logo"
    | "discard"
    | "new-version"
    | "leave";

type ApiData = Record<string, unknown> & {
    error?: string;
    code?: string;
};

const inputClass =
    "w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600 disabled:cursor-not-allowed disabled:opacity-60";

const cardClass =
    "rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5";

const primaryBtn =
    "min-h-[44px] rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

const ghostBtn =
    "min-h-[44px] rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50";

const dangerBtn =
    "min-h-[44px] rounded-xl border border-red-500/40 px-5 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50";

const EMPTY_FORM: FormState = {
    department: "",
    workLocation: "",
    bankName: "",
    accountNumber: "",
    panNumber: "",
    maskAccountNumber: true,
    maskPanNumber: true,
    netPayable: "",
};

async function call(url: string, init?: RequestInit) {
    try {
        const response = await fetch(url, init);
        const data = (await response.json().catch(() => ({}))) as ApiData;

        return { ok: response.ok, data };
    } catch {
        return {
            ok: false,
            data: {
                error: "Network error. Please try again.",
            } as ApiData,
        };
    }
}

function jsonInit(method: string, body: unknown): RequestInit {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

function formToPayload(form: FormState) {
    return {
        content: {
            department: form.department,
            workLocation: form.workLocation,
            bankName: form.bankName,
            accountNumber: form.accountNumber,
            panNumber: form.panNumber,
            maskAccountNumber: form.maskAccountNumber,
            maskPanNumber: form.maskPanNumber,
        },
        netPayable: form.netPayable,
    };
}

function contentToForm(
    content: PayslipContent,
    netPayable: string,
): FormState {
    return {
        department: content.department,
        workLocation: content.workLocation,
        bankName: content.bankName,
        accountNumber: content.accountNumber,
        panNumber: content.panNumber,
        maskAccountNumber: content.maskAccountNumber ?? true,
        maskPanNumber: content.maskPanNumber ?? true,
        netPayable,
    };
}

function formatMoney(value: string) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "—";

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: Number.isInteger(number) ? 0 : 2,
        maximumFractionDigits: 2,
    }).format(number);
}

function formatDate(iso: string | null) {
    if (!iso) return "—";

    return new Date(iso).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
    });
}

function StatusBadge({ status }: { status: Status }) {
    return (
        <span
            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                status === "PUBLISHED"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
            }`}
        >
            {status === "PUBLISHED" ? "Published" : "Draft"}
        </span>
    );
}

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                {label}
            </span>

            {children}

            {hint && (
                <span className="mt-1 block text-xs text-zinc-500">
                    {hint}
                </span>
            )}
        </label>
    );
}

function MaskToggle({
    label,
    checked,
    disabled,
    onChange,
}: {
    label: string;
    checked: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <label className="mt-1 flex min-h-[44px] items-center gap-2 text-xs text-zinc-400">
            <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-500"
                checked={checked}
                disabled={disabled}
                onChange={(event) => onChange(event.target.checked)}
            />
            {label}
        </label>
    );
}

export default function AdminPayslips() {
    const [month, setMonth] = useState(() =>
        previousMonthKey(currentMonthKeyIST()),
    );

    const [staffList, setStaffList] = useState<StaffOption[]>([]);
    const [rows, setRows] = useState<PayslipRow[]>([]);
    const [loadingRows, setLoadingRows] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const latestLoad = useRef(0);
    const [pickStaffId, setPickStaffId] = useState("");
    const [editor, setEditor] = useState<EditorState | null>(null);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState<ConfirmKind | null>(null);

    const maxMonth = currentMonthKeyIST();

    const loadRows = useCallback(async () => {
        const requestNo = ++latestLoad.current;
        setLoadingRows(true);

        const { ok, data } = await call(
            `/api/admin/payslips?month=${encodeURIComponent(month)}&page=${page}`,
        );

        // A newer month/page request has replaced this one.
        if (requestNo !== latestLoad.current) return;

        if (ok) {
            const pages = (data.totalPages as number) ?? 1;

            // The page emptied (for example a draft was discarded): step back.
            if (page > pages) {
                setPage(pages);
                return;
            }

            setTotalPages(pages);
            setRows((data.payslips as PayslipRow[]) ?? []);
        } else {
            toast.error(data.error ?? "Unable to load payslips.");
        }

        setLoadingRows(false);
    }, [month, page]);

    useEffect(() => {
        void (async () => {
            const { ok, data } = await call("/api/admin/payslips/staff");

            if (ok) {
                setStaffList((data.staff as StaffOption[]) ?? []);
            } else {
                toast.error(data.error ?? "Unable to load employees.");
            }
        })();
    }, []);

    useEffect(() => {
        void loadRows();
    }, [loadRows]);

    const dirty = useMemo(() => {
        if (!editor || editor.status === "PUBLISHED") return false;

        return (
            editor.id === null ||
            JSON.stringify(editor.form) !== editor.savedForm
        );
    }, [editor]);

    const amountWords = useMemo(() => {
        if (!editor) return "";

        const text = editor.form.netPayable.trim();

        if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) return "";

        try {
            return amountToWords(text);
        } catch {
            return "";
        }
    }, [editor]);

    const readOnly = editor?.status === "PUBLISHED";

    const isLatestPublished =
        editor?.status === "PUBLISHED" &&
        editor.versions[0]?.id === editor.id;

    function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
        setEditor((current) =>
            current
                ? {
                      ...current,
                      form: {
                          ...current.form,
                          [key]: value,
                      },
                  }
                : current,
        );
    }

    async function openPayslip(id: string) {
        setBusy(true);

        const { ok, data } = await call(`/api/admin/payslips/${id}`);

        setBusy(false);

        if (!ok) {
            toast.error(data.error ?? "Unable to open the payslip.");
            return;
        }

        const payslip = data.payslip as {
            id: string;
            staffId: string;
            month: string;
            versionNo: number;
            status: Status;
            content: PayslipContent;
            netPayable: string;
        };

        const staff = data.staff as {
            fullName: string;
            employeeId: string;
            designation: string;
            joiningDate: string;
        };

        const form = contentToForm(
            payslip.content,
            payslip.netPayable,
        );

        setEditor({
            id: payslip.id,
            staffId: payslip.staffId,
            staffName: staff.fullName,
            employeeId: staff.employeeId,
            designation: staff.designation,
            joiningDate: staff.joiningDate,
            month: payslip.month,
            versionNo: payslip.versionNo,
            status: payslip.status,
            form,
            savedForm: JSON.stringify(form),
            versions: (data.versions as VersionRow[]) ?? [],
        });
    }

    async function startForStaff() {
        if (!pickStaffId) {
            toast.error("Select an employee first.");
            return;
        }

        setBusy(true);

        // Ask the server: the list on screen holds only one page.
        const found = await call(
            `/api/admin/payslips?month=${encodeURIComponent(month)}&staffId=${encodeURIComponent(pickStaffId)}`,
        );

        if (!found.ok) {
            setBusy(false);
            toast.error(found.data.error ?? "Unable to check existing payslips.");
            return;
        }

        const existing = (found.data.payslips as PayslipRow[])[0];

        if (existing) {
            toast.info(
                "A payslip already exists for this month. Opening it.",
            );

            await openPayslip(existing.id);
            return;
        }

        const { ok, data } = await call(
            `/api/admin/payslips/prefill?staffId=${encodeURIComponent(pickStaffId)}&month=${encodeURIComponent(month)}`,
        );

        setBusy(false);

        if (!ok) {
            toast.error(data.error ?? "Unable to load suggestions.");
            return;
        }

        const staff = data.staff as {
            fullName: string;
            employeeId: string;
            designation: string;
            joiningDate: string;
        };

        const carry = data.carryOver as Pick<
            FormState,
            | "department"
            | "workLocation"
            | "bankName"
            | "accountNumber"
            | "panNumber"
            | "maskAccountNumber"
            | "maskPanNumber"
        >;

        const form: FormState = {
            ...EMPTY_FORM,
            ...carry,
        };

        setEditor({
            id: null,
            staffId: pickStaffId,
            staffName: staff.fullName,
            employeeId: staff.employeeId,
            designation: staff.designation,
            joiningDate: staff.joiningDate,
            month,
            versionNo: 1,
            status: null,
            form,
            savedForm: "",
            versions: [],
        });
    }

    /** Saves the draft and returns its id (or null on failure). */
    async function saveDraft(): Promise<string | null> {
        if (!editor || editor.status === "PUBLISHED") {
            return editor?.id ?? null;
        }

        setBusy(true);
        toast.dismiss();

        const payload = formToPayload(editor.form);
        const isNew = editor.id === null;

        const { ok, data } = isNew
            ? await call(
                  "/api/admin/payslips",
                  jsonInit("POST", {
                      staffId: editor.staffId,
                      month: editor.month,
                      ...payload,
                  }),
              )
            : await call(
                  `/api/admin/payslips/${editor.id}`,
                  jsonInit("PATCH", payload),
              );

        setBusy(false);

        if (!ok) {
            toast.error(data.error ?? "Unable to save the draft.");
            return null;
        }

        const id = isNew
            ? (data.id as string)
            : (editor.id as string);

        setEditor((current) =>
            current
                ? {
                      ...current,
                      id,
                      status: "DRAFT",
                      savedForm: JSON.stringify(editor.form),
                      versions: isNew
                          ? [
                                {
                                    id,
                                    versionNo: 1,
                                    status: "DRAFT",
                                    publishedAt: null,
                                },
                            ]
                          : current.versions,
                  }
                : current,
        );

        toast.success("Draft saved.");
        void loadRows();

        return id;
    }

    async function openPdf(
        disposition: "inline" | "attachment",
    ) {
        if (!editor) return;

        const preview =
            disposition === "inline"
                ? window.open("about:blank", "_blank")
                : null;

        let id = editor.id;

        if (editor.status !== "PUBLISHED" && (dirty || !id)) {
            id = await saveDraft();

            if (!id) {
                preview?.close();
                return;
            }
        }

        const url = `/api/admin/payslips/${id}/pdf?disposition=${disposition}`;

        if (preview) {
            preview.location.href = url;
        } else {
            const link = document.createElement("a");
            link.href = url;
            link.download = "";
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
    }

    async function publish(allowWithoutLogo: boolean) {
        if (!editor) return;

        let id = editor.id;

        if (dirty || !id) {
            id = await saveDraft();

            if (!id) return;
        }

        setBusy(true);

        const { ok, data } = await call(
            `/api/admin/payslips/${id}/publish`,
            jsonInit("POST", { allowWithoutLogo }),
        );

        setBusy(false);

        if (!ok) {
            if (data.code === "LOGO_UNAVAILABLE") {
                setConfirm("publish-no-logo");
                return;
            }

            toast.error(data.error ?? "Unable to publish the payslip.");
            return;
        }

        toast.success("Payslip published.");
        await openPayslip(id);
        void loadRows();
    }

    async function createNewVersion() {
        if (!editor?.id) return;

        setBusy(true);

        const { ok, data } = await call(
            `/api/admin/payslips/${editor.id}/new-version`,
            { method: "POST" },
        );

        setBusy(false);

        if (!ok) {
            toast.error(data.error ?? "Unable to start a correction.");
            return;
        }

        toast.success("Correction draft created.");
        await openPayslip(data.id as string);
        void loadRows();
    }

    async function discardDraft() {
        if (!editor) return;

        if (!editor.id) {
            setEditor(null);
            return;
        }

        setBusy(true);

        const { ok, data } = await call(
            `/api/admin/payslips/${editor.id}`,
            { method: "DELETE" },
        );

        setBusy(false);

        if (!ok) {
            toast.error(data.error ?? "Unable to discard the draft.");
            return;
        }

        toast.success("Draft discarded.");
        setEditor(null);
        void loadRows();
    }

    function handleConfirm() {
        const kind = confirm;

        setConfirm(null);

        if (kind === "publish") void publish(false);
        else if (kind === "publish-no-logo") void publish(true);
        else if (kind === "discard") void discardDraft();
        else if (kind === "new-version") void createNewVersion();
        else if (kind === "leave") setEditor(null);
    }

    const confirmCopy: Record<
        ConfirmKind,
        {
            title: string;
            message: string;
            label: string;
            tone: "danger" | "success";
        }
    > = {
        publish: {
            title: "Publish this payslip?",
            message: `Once published, ${editor?.staffName ?? "the employee"} can see and download it, and this version can never be edited. To fix a mistake later you will create a new version.`,
            label: "Publish",
            tone: "success",
        },
        "publish-no-logo": {
            title: "Publish without the studio logo?",
            message:
                "The studio logo could not be loaded. A published payslip cannot be changed later, so it would permanently have no logo. You can cancel, try again later, or publish anyway.",
            label: "Publish without logo",
            tone: "danger",
        },
        discard: {
            title: "Discard this draft?",
            message:
                "The draft will be deleted. Published versions are not affected.",
            label: "Discard draft",
            tone: "danger",
        },
        "new-version": {
            title: "Create a corrected version?",
            message: `This starts a new draft (version ${(editor?.versions[0]?.versionNo ?? 0) + 1}) copied from this payslip. The published version stays available unchanged.`,
            label: "Create new version",
            tone: "success",
        },
        leave: {
            title: "Leave without saving?",
            message: "You have unsaved changes that will be lost.",
            label: "Leave",
            tone: "danger",
        },
    };

    const activeCopy = confirm
        ? confirmCopy[confirm]
        : null;

    /* ---------------- editor ---------------- */

    if (editor) {
        return (
            <section className="min-w-0 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() =>
                            dirty
                                ? setConfirm("leave")
                                : setEditor(null)
                        }
                        disabled={busy}
                        className={ghostBtn}
                    >
                        ← Back to payslips
                    </button>

                    <div className="flex items-center gap-3">
                        <span className="text-sm text-zinc-400">
                            Version {editor.versionNo}
                        </span>

                        {editor.status ? (
                            <StatusBadge status={editor.status} />
                        ) : (
                            <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-300">
                                Not saved
                            </span>
                        )}
                    </div>
                </div>

                <div className={cardClass}>
                    <h2 className="text-lg font-semibold text-white">
                        {editor.staffName}
                    </h2>

                    <p className="mt-1 text-sm text-zinc-400">
                        {editor.employeeId} · {editor.designation} · Joined{" "}
                        {formatDate(editor.joiningDate)} ·{" "}
                        {monthLabel(editor.month)}
                    </p>

                    {readOnly && (
                        <p className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                            This version is published and read-only.
                            {isLatestPublished
                                ? " To correct it, create a new version."
                                : " It is an older version kept for history."}
                        </p>
                    )}
                </div>

                {editor.versions.length > 1 && (
                    <div className={cardClass}>
                        <p className="mb-3 text-sm font-medium text-white">
                            Versions
                        </p>

                        <div className="flex flex-wrap gap-2">
                            {editor.versions.map((version) => (
                                <button
                                    key={version.id}
                                    type="button"
                                    disabled={
                                        busy ||
                                        version.id === editor.id
                                    }
                                    onClick={() =>
                                        dirty
                                            ? setConfirm("leave")
                                            : void openPayslip(version.id)
                                    }
                                    className={`rounded-xl border px-4 py-2 text-sm transition disabled:cursor-default ${
                                        version.id === editor.id
                                            ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                                            : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                                    }`}
                                >
                                    v{version.versionNo} ·{" "}
                                    {version.status === "PUBLISHED"
                                        ? "Published"
                                        : "Draft"}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className={`${cardClass} space-y-4`}>
                    <p className="text-sm font-medium text-white">
                        Employment and bank details
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Department">
                            <input
                                className={inputClass}
                                value={editor.form.department}
                                onChange={(event) =>
                                    setField("department", event.target.value)
                                }
                                disabled={readOnly || busy}
                                maxLength={80}
                            />
                        </Field>

                        <Field label="Location">
                            <input
                                className={inputClass}
                                value={editor.form.workLocation}
                                onChange={(event) =>
                                    setField("workLocation", event.target.value)
                                }
                                disabled={readOnly || busy}
                                maxLength={80}
                            />
                        </Field>

                        <Field label="Bank name">
                            <input
                                className={inputClass}
                                value={editor.form.bankName}
                                onChange={(event) =>
                                    setField("bankName", event.target.value)
                                }
                                disabled={readOnly || busy}
                                maxLength={80}
                            />
                        </Field>

                        <div className="min-w-0">
                        <Field label="Account number">
                            <input
                                className={inputClass}
                                value={editor.form.accountNumber}
                                onChange={(event) =>
                                    setField("accountNumber", event.target.value)
                                }
                                disabled={readOnly || busy}
                                inputMode="numeric"
                                autoComplete="off"
                                maxLength={30}
                            />
                        </Field>

                        <MaskToggle
                            label="Mask account number in PDF (show last 4 only)"
                            checked={editor.form.maskAccountNumber}
                            disabled={readOnly || busy}
                            onChange={(checked) => setField("maskAccountNumber", checked)}
                        />
                        </div>

                        <div className="min-w-0">
                        <Field label="PAN number">
                            <input
                                className={inputClass}
                                value={editor.form.panNumber}
                                onChange={(event) =>
                                    setField(
                                        "panNumber",
                                        event.target.value.toUpperCase(),
                                    )
                                }
                                disabled={readOnly || busy}
                                autoComplete="off"
                                maxLength={12}
                            />
                        </Field>

                        <MaskToggle
                            label="Mask PAN in PDF (show last 4 only)"
                            checked={editor.form.maskPanNumber}
                            disabled={readOnly || busy}
                            onChange={(checked) => setField("maskPanNumber", checked)}
                        />
                        </div>
                    </div>
                </div>

                <div className={`${cardClass} space-y-4`}>
                    <Field
                        label="Final net payable (₹)"
                        hint="Entered manually. Nothing is calculated for you."
                    >
                        <input
                            className={inputClass}
                            value={editor.form.netPayable}
                            onChange={(event) =>
                                setField("netPayable", event.target.value)
                            }
                            disabled={readOnly || busy}
                            inputMode="decimal"
                            placeholder="0.00"
                        />
                    </Field>

                    <div>
                        <p className="text-xs font-medium text-zinc-400">
                            Amount in words
                        </p>

                        <p className="mt-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-200">
                            {amountWords ||
                                "Enter a valid amount to see it in words."}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
                    {!readOnly && (
                        <>
                            {editor.status === "DRAFT" ||
                            editor.id === null ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        editor.id === null
                                            ? setEditor(null)
                                            : setConfirm("discard")
                                    }
                                    disabled={busy}
                                    className={dangerBtn}
                                >
                                    {editor.id === null
                                        ? "Cancel"
                                        : "Discard draft"}
                                </button>
                            ) : null}

                            <button
                                type="button"
                                onClick={() => void saveDraft()}
                                disabled={busy || !dirty}
                                className={ghostBtn}
                            >
                                {busy ? "Please wait…" : "Save draft"}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => void openPdf("inline")}
                        disabled={busy}
                        className={ghostBtn}
                    >
                        Preview PDF
                    </button>

                    {readOnly && (
                        <button
                            type="button"
                            onClick={() => void openPdf("attachment")}
                            disabled={busy}
                            className={ghostBtn}
                        >
                            Download PDF
                        </button>
                    )}

                    {!readOnly && (
                        <button
                            type="button"
                            onClick={() => setConfirm("publish")}
                            disabled={busy}
                            className={primaryBtn}
                        >
                            Publish
                        </button>
                    )}

                    {isLatestPublished && (
                        <button
                            type="button"
                            onClick={() => setConfirm("new-version")}
                            disabled={busy}
                            className={primaryBtn}
                        >
                            Create corrected version
                        </button>
                    )}
                </div>

                {activeCopy && (
                    <ConfirmDialog
                        open
                        title={activeCopy.title}
                        message={<p>{activeCopy.message}</p>}
                        confirmLabel={activeCopy.label}
                        tone={activeCopy.tone}
                        loading={busy}
                        onConfirm={handleConfirm}
                        onCancel={() => setConfirm(null)}
                    />
                )}
            </section>
        );
    }

    /* ---------------- list ---------------- */

    return (
        <section className="min-w-0 space-y-5">
            <div
                className={`${cardClass} grid gap-4 sm:grid-cols-[200px_1fr_auto] sm:items-end`}
            >
                <Field label="Payslip month">
                    <input
                        className={inputClass}
                        type="month"
                        value={month}
                        max={maxMonth}
                        onChange={(event) =>
                            event.target.value &&
                            (setMonth(event.target.value), setPage(1))
                        }
                    />
                </Field>

                <Field label="Employee">
                    <select
                        className={inputClass}
                        value={pickStaffId}
                        onChange={(event) =>
                            setPickStaffId(event.target.value)
                        }
                    >
                        <option value="">Select an employee</option>

                        {staffList.map((staff) => (
                            <option key={staff.id} value={staff.id}>
                                {staff.fullName} ({staff.employeeId})
                                {staff.isActive ? "" : " – inactive"}
                            </option>
                        ))}
                    </select>
                </Field>

                <button
                    type="button"
                    onClick={() => void startForStaff()}
                    disabled={busy || !pickStaffId}
                    className={primaryBtn}
                >
                    {busy ? "Please wait…" : "Create / open payslip"}
                </button>
            </div>

            {loadingRows ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center text-sm text-zinc-400">
                    Loading payslips…
                </div>
            ) : rows.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center">
                    <p className="text-sm font-medium text-white">
                        No payslips for {monthLabel(month)}
                    </p>

                    <p className="mt-1 text-sm text-zinc-400">
                        Pick an employee above to create one.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {rows.map((row) => (
                        <div
                            key={row.id}
                            className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-semibold text-white">
                                    {row.staffName}
                                </p>

                                <p className="mt-0.5 text-sm text-zinc-400">
                                    {row.employeeId} · Version {row.versionNo} ·{" "}
                                    {row.status === "PUBLISHED"
                                        ? `Published ${formatDate(row.publishedAt)}`
                                        : `Edited ${formatDate(row.updatedAt)}`}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <span className="text-sm font-semibold tabular-nums text-white">
                                    {formatMoney(row.netPayable)}
                                </span>

                                <StatusBadge status={row.status} />

                                <button
                                    type="button"
                                    onClick={() => void openPayslip(row.id)}
                                    disabled={busy}
                                    className={ghostBtn}
                                >
                                    {row.status === "DRAFT"
                                        ? "Edit"
                                        : "Open"}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {totalPages > 1 && (
                <nav
                    aria-label="Payslip pages"
                    className="flex items-center justify-between gap-3"
                >
                    <button
                        type="button"
                        onClick={() => setPage(page - 1)}
                        disabled={loadingRows || page <= 1}
                        className={ghostBtn}
                    >
                        Previous
                    </button>

                    <span className="text-sm text-zinc-400">
                        Page {page} of {totalPages}
                    </span>

                    <button
                        type="button"
                        onClick={() => setPage(page + 1)}
                        disabled={loadingRows || page >= totalPages}
                        className={ghostBtn}
                    >
                        Next
                    </button>
                </nav>
            )}
        </section>
    );
}

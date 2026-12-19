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
    "w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-base [@media(pointer:fine)]:text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-600 disabled:cursor-not-allowed disabled:opacity-60";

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

/* ---------------- filter options ---------------- */

const STATUS_OPTIONS = [
    { value: "ALL", label: "All" },
    { value: "PUBLISHED", label: "Published" },
    { value: "DRAFT", label: "Draft" },
];

const SORT_OPTIONS = [
    { value: "publishedAt:desc", label: "Recently published" },
    { value: "publishedAt:asc", label: "Oldest published" },
    { value: "updatedAt:desc", label: "Recently updated" },
    { value: "employeeName:asc", label: "Employee name (A–Z)" },
    { value: "employeeName:desc", label: "Employee name (Z–A)" },
    { value: "netPayable:desc", label: "Highest net payable" },
    { value: "netPayable:asc", label: "Lowest net payable" },
];

const PAGE_SIZES = [10, 20, 50, 100];

const STAFF_ENDPOINT = "/api/admin/payslips/staff";
const MONTH_KEY = /^\d{4}-\d{2}$/;
const DEFAULT_SORT = "publishedAt:desc";
const DEFAULT_PAGE_SIZE = 10;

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

function FilterIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
        >
            <path d="M3 5h18M6 12h12M10 19h4" />
        </svg>
    );
}

function FilterChip({
    label,
    onRemove,
}: {
    label: string;
    onRemove: () => void;
}) {
    return (
        <span className="inline-flex min-h-[32px] items-center gap-2 rounded-full bg-emerald-500/15 py-1 pl-3 pr-1.5 text-xs font-medium text-emerald-300">
            {label}
            <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove filter: ${label}`}
                className="relative grid h-5 w-5 place-items-center rounded-full bg-white/10 text-emerald-100 transition after:absolute after:-inset-3 hover:bg-white/20"
            >
                ×
            </button>
        </span>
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
    const [totalRows, setTotalRows] = useState(0);

    // Payslip list filters. These are separate from the employee picker.
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [sortBy, setSortBy] = useState("publishedAt");
    const [sortOrder, setSortOrder] = useState("desc");
    const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

    // Filter popover.
    const [filterOpen, setFilterOpen] = useState(false);
    const filterRef = useRef<HTMLDivElement>(null);
    const filterButtonRef = useRef<HTMLButtonElement>(null);
    const [popoverMaxHeight, setPopoverMaxHeight] = useState(480);

    const latestLoad = useRef(0);

    const [pickStaffId, setPickStaffId] = useState("");
    const [staffSearch, setStaffSearch] = useState("");
    const [editor, setEditor] = useState<EditorState | null>(null);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
    const [isStaffDropdownOpen, setIsStaffDropdownOpen] = useState(false);

    const maxMonth = currentMonthKeyIST();

    const selectedStaff = staffList.find(
        (staff) => staff.id === pickStaffId,
    );

    const filteredStaffList = useMemo(() => {
        const query = staffSearch.trim().toLowerCase();

        if (!query) return staffList;

        return staffList.filter((staff) => {
            return (
                staff.fullName.toLowerCase().includes(query) ||
                staff.employeeId.toLowerCase().includes(query)
            );
        });
    }, [staffList, staffSearch]);

    const loadRows = useCallback(async () => {
        const requestNo = ++latestLoad.current;

        // Browsers without a month picker let users type a partial value.
        if (!MONTH_KEY.test(month)) {
            setLoadingRows(false);
            return;
        }

        setLoadingRows(true);

        const params = new URLSearchParams({
            month,
            page: String(page),
            pageSize: String(pageSize),
            search: "",
            status: statusFilter,
            sort: sortBy,
            order: sortOrder,
        });

        if (pickStaffId) params.set("staffId", pickStaffId);

        const { ok, data } = await call(
            `/api/admin/payslips?${params.toString()}`,
        );

        // Ignore an older request if newer filters have been selected.
        if (requestNo !== latestLoad.current) return;

        if (ok) {
            const pages = Math.max(1, Number(data.totalPages) || 1);

            if (page > pages) {
                setPage(pages);
                return;
            }

            setTotalPages(pages);
            setTotalRows(Number(data.total) || 0);
            setRows((data.payslips as PayslipRow[]) ?? []);
        } else {
            setRows([]);
            setTotalRows(0);
            toast.error(data.error ?? "Unable to load payslips.");
        }

        setLoadingRows(false);
    }, [month, page, pageSize, statusFilter, sortBy, sortOrder, pickStaffId]);

    useEffect(() => {
        void loadRows();
    }, [loadRows]);

    useEffect(() => {
        void (async () => {
            const { ok, data } = await call(STAFF_ENDPOINT);

            if (ok) setStaffList((data.staff as StaffOption[]) ?? []);
            else {
                toast.error(data.error ?? "Unable to load employees.", {
                    toastId: "staff-load-error",
                });
            }
        })();
    }, []);

    /* ---------------- filter popover helpers ---------------- */

    const sortValue = `${sortBy}:${sortOrder}`;

    const sortLabel =
        SORT_OPTIONS.find((option) => option.value === sortValue)?.label ??
        "";

    const statusActive = statusFilter !== "ALL";
    const sortActive = sortValue !== DEFAULT_SORT;
    const sizeActive = pageSize !== DEFAULT_PAGE_SIZE;

    const activeCount =
        Number(statusActive) + Number(sortActive) + Number(sizeActive);

    function resetStatus() {
        setStatusFilter("ALL");
        setPage(1);
    }

    function resetSort() {
        setSortBy("publishedAt");
        setSortOrder("desc");
        setPage(1);
    }

    function resetPageSize() {
        setPageSize(DEFAULT_PAGE_SIZE);
        setPage(1);
    }

    function clearFilters() {
        resetStatus();
        resetSort();
        resetPageSize();
    }

    // Close the popover on outside click or Esc.
    useEffect(() => {
        if (!filterOpen) return;

        const onPointerDown = (event: PointerEvent) => {
            if (!filterRef.current?.contains(event.target as Node)) {
                setFilterOpen(false);
            }
        };

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setFilterOpen(false);
                filterButtonRef.current?.focus();
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [filterOpen]);

    // Keep the popover inside the visible screen; its body scrolls if needed.
    useEffect(() => {
        if (!filterOpen) return;

        const fit = () => {
            const rect = filterButtonRef.current?.getBoundingClientRect();

            if (!rect) return;

            setPopoverMaxHeight(
                Math.min(
                    560,
                    Math.max(260, window.innerHeight - rect.bottom - 16),
                ),
            );
        };

        fit();
        window.addEventListener("resize", fit);
        window.addEventListener("scroll", fit, true);

        return () => {
            window.removeEventListener("resize", fit);
            window.removeEventListener("scroll", fit, true);
        };
    }, [filterOpen]);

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

    function setField<K extends keyof FormState>(
        key: K,
        value: FormState[K],
    ) {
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
            versions: [...((data.versions as VersionRow[]) ?? [])].sort(
                (a, b) => b.versionNo - a.versionNo,
            ),
        });
    }

    async function startForStaff() {
        if (!pickStaffId) {
            toast.error("Select an employee first.");
            return;
        }

        setBusy(true);

        // Check the server because the visible list contains only one page.
        const found = await call(
            `/api/admin/payslips?month=${encodeURIComponent(month)}&staffId=${encodeURIComponent(pickStaffId)}`,
        );

        if (!found.ok) {
            setBusy(false);
            toast.error(
                found.data.error ?? "Unable to check existing payslips.",
            );
            return;
        }

        const existing = (found.data.payslips as PayslipRow[] | undefined)?.[0];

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

    /** Saves the draft and returns its id, or null on failure. */
    async function saveDraft(): Promise<string | null> {
        if (!editor || editor.status === "PUBLISHED") {
            return editor?.id ?? null;
        }

        setBusy(true);
        toast.dismiss();

        const snapshot = editor.form;
        const payload = formToPayload(snapshot);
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
                      savedForm: JSON.stringify(snapshot),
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
            <section className="mx-auto w-full min-w-0 max-w-6xl space-y-5">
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
                    <h2 className="break-words text-lg font-semibold text-white">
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
                                    className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm transition disabled:cursor-default ${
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

                    <div className="grid gap-4 md:grid-cols-2">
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
                                onChange={(checked) =>
                                    setField("maskAccountNumber", checked)
                                }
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
                                onChange={(checked) =>
                                    setField("maskPanNumber", checked)
                                }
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

                        <p className="mt-1.5 break-words rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-200">
                            {amountWords ||
                                "Enter a valid amount to see it in words."}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:justify-end">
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
                        className={`${ghostBtn} ${readOnly ? "" : "col-span-2"}`}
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
                            className={`${primaryBtn} col-span-2`}
                        >
                            Publish
                        </button>
                    )}

                    {isLatestPublished && (
                        <button
                            type="button"
                            onClick={() => setConfirm("new-version")}
                            disabled={busy}
                            className={`${primaryBtn} col-span-2`}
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
        <section className="mx-auto w-full min-w-0 max-w-6xl space-y-5">
            <div className={cardClass}>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[200px_minmax(0,1fr)_auto_auto] xl:items-end">
                    <Field label="Payslip month">
                        <input
                            className={`${inputClass} block min-h-[46px] min-w-0 appearance-none [color-scheme:dark]`}
                            type="month"
                            placeholder="YYYY-MM"
                            pattern="\d{4}-\d{2}"
                            value={month}
                            max={maxMonth}
                            onChange={(event) => {
                                if (event.target.value) {
                                    setMonth(event.target.value);
                                    setPage(1);
                                }
                            }}
                        />
                    </Field>

                    <div className="relative min-w-0">
                        <Field label="Employee">
                            <input
                                type="text"
                                role="combobox"
                                aria-expanded={isStaffDropdownOpen}
                                aria-controls="staff-listbox"
                                aria-autocomplete="list"
                                className={inputClass}
                                value={
                                    isStaffDropdownOpen
                                        ? staffSearch
                                        : selectedStaff
                                          ? `${selectedStaff.fullName} (${selectedStaff.employeeId})`
                                          : ""
                                }
                                placeholder="Search by name or employee ID..."
                                onFocus={() => {
                                    setStaffSearch("");
                                    setIsStaffDropdownOpen(true);
                                }}
                                onChange={(event) => {
                                    setStaffSearch(event.target.value);
                                    setPickStaffId("");
                                    setIsStaffDropdownOpen(true);
                                }}
                                onBlur={() => setIsStaffDropdownOpen(false)}
                                onKeyDown={(event) => {
                                    if (event.key === "Escape") {
                                        setIsStaffDropdownOpen(false);
                                    } else if (
                                        event.key === "Enter" &&
                                        isStaffDropdownOpen &&
                                        filteredStaffList[0]
                                    ) {
                                        // shortcut: Enter picks the first match, add arrow-key navigation if staff lists get long.
                                        event.preventDefault();
                                        setPickStaffId(filteredStaffList[0].id);
                                        setStaffSearch("");
                                        setIsStaffDropdownOpen(false);
                                    }
                                }}
                            />
                        </Field>

                        {isStaffDropdownOpen && (
                            <div
                                id="staff-listbox"
                                role="listbox"
                                className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[min(15rem,40dvh)] overscroll-contain overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl"
                            >
                                {filteredStaffList.length > 0 ? (
                                    filteredStaffList.map((staff) => (
                                        <button
                                            key={staff.id}
                                            type="button"
                                            role="option"
                                            aria-selected={staff.id === pickStaffId}
                                            className="w-full px-4 py-3 text-left text-sm text-white transition hover:bg-zinc-800"
                                            onPointerDown={(event) =>
                                                event.preventDefault()
                                            }
                                            onClick={() => {
                                                setPickStaffId(staff.id);
                                                setStaffSearch("");
                                                setIsStaffDropdownOpen(false);
                                            }}
                                        >
                                            {staff.fullName} ({staff.employeeId})
                                            {!staff.isActive && " – inactive"}
                                        </button>
                                    ))
                                ) : (
                                    <p className="px-4 py-3 text-sm text-zinc-400">
                                        No employees found.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Filter + Create sit side by side on small screens */}
                    <div className="flex gap-3 sm:col-span-2 xl:contents">
                    <div ref={filterRef} className="relative">
                        <button
                            ref={filterButtonRef}
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={filterOpen}
                            onClick={() => setFilterOpen((open) => !open)}
                            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 ${
                                filterOpen
                                    ? "border-emerald-400"
                                    : "border-zinc-700"
                            }`}
                        >
                            <FilterIcon />
                            Filter
                            {activeCount > 0 && (
                                <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-emerald-500 px-1 text-xs font-bold text-zinc-950">
                                    {activeCount}
                                </span>
                            )}
                        </button>

                        {filterOpen && (
                            <>
                                <div
                                    aria-hidden="true"
                                    onClick={() => setFilterOpen(false)}
                                    className="fixed inset-0 z-50 bg-black/60 xl:hidden"
                                />
                                <div
                                    role="dialog"
                                    aria-label="Filter payslips"
                                    style={{ "--pop-max": `${popoverMaxHeight}px` } as React.CSSProperties}
                                    className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[85dvh] flex-col rounded-t-2xl border border-zinc-700 bg-zinc-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/50 sm:mx-auto sm:max-w-md xl:absolute xl:inset-x-auto xl:bottom-auto xl:right-0 xl:top-full xl:z-40 xl:mt-2 xl:max-h-[var(--pop-max)] xl:w-[340px] xl:rounded-2xl"
                                >
                                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                                    <div>
                                        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                            Status
                                        </p>

                                        <div className="flex flex-wrap gap-2">
                                            {STATUS_OPTIONS.map((option) => (
                                                <button
                                                    key={option.value}
                                                    type="button"
                                                    aria-pressed={
                                                        statusFilter ===
                                                        option.value
                                                    }
                                                    onClick={() => {
                                                        setStatusFilter(
                                                            option.value,
                                                        );
                                                        setPage(1);
                                                    }}
                                                    className={`min-h-[44px] rounded-full border px-3.5 xl:min-h-[36px] text-sm font-medium transition ${
                                                        statusFilter ===
                                                        option.value
                                                            ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                                                            : "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                                                    }`}
                                                >
                                                    {option.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                            Sort by
                                        </p>

                                        <div
                                            role="radiogroup"
                                            aria-label="Sort by"
                                        >
                                            {SORT_OPTIONS.map((option) => {
                                                const selected =
                                                    sortValue === option.value;

                                                return (
                                                    <button
                                                        key={option.value}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={selected}
                                                        onClick={() => {
                                                            const [sort, order] =
                                                                option.value.split(
                                                                    ":",
                                                                );

                                                            setSortBy(sort);
                                                            setSortOrder(order);
                                                            setPage(1);
                                                        }}
                                                        className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2.5 xl:min-h-[36px] text-left text-sm text-zinc-200 transition hover:bg-zinc-800 ${
                                                            selected
                                                                ? "bg-white/5"
                                                                : ""
                                                        }`}
                                                    >
                                                        <span
                                                            className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                                                                selected
                                                                    ? "border-emerald-400 bg-emerald-400 shadow-[inset_0_0_0_3px_#18181b]"
                                                                    : "border-zinc-500"
                                                            }`}
                                                        />
                                                        {option.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                            Records per page
                                        </p>

                                        <div className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-950 p-1">
                                            {PAGE_SIZES.map((size) => (
                                                <button
                                                    key={size}
                                                    type="button"
                                                    aria-pressed={
                                                        pageSize === size
                                                    }
                                                    onClick={() => {
                                                        setPageSize(size);
                                                        setPage(1);
                                                    }}
                                                    className={`min-h-[44px] rounded-lg text-sm font-medium transition xl:min-h-[36px] ${
                                                        pageSize === size
                                                            ? "bg-zinc-700 text-white"
                                                            : "text-zinc-400 hover:text-white"
                                                    }`}
                                                >
                                                    {size}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 flex shrink-0 items-center justify-between border-t border-zinc-800 pt-4">
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        disabled={activeCount === 0}
                                        className="min-h-[44px] py-2 text-sm font-medium text-zinc-400 underline transition hover:text-white disabled:no-underline disabled:opacity-40"
                                    >
                                        Clear all
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFilterOpen(false);
                                            filterButtonRef.current?.focus();
                                        }}
                                        className="min-h-[44px] rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
                                    >
                                        Show {totalRows} result
                                        {totalRows === 1 ? "" : "s"}
                                    </button>
                                </div>
                                </div>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => void startForStaff()}
                        disabled={busy || !pickStaffId}
                        className={`${primaryBtn} flex-1 lg:flex-none`}
                    >
                        {busy ? "Please wait…" : "Create / open payslip"}
                    </button>
                    </div>
                </div>

                {/* Active filters + result count */}
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-5">
                    {statusActive && (
                        <FilterChip
                            label={`Status: ${
                                STATUS_OPTIONS.find(
                                    (option) => option.value === statusFilter,
                                )?.label ?? statusFilter
                            }`}
                            onRemove={resetStatus}
                        />
                    )}

                    {sortActive && (
                        <FilterChip
                            label={`Sort: ${sortLabel}`}
                            onRemove={resetSort}
                        />
                    )}

                    {sizeActive && (
                        <FilterChip
                            label={`${pageSize} per page`}
                            onRemove={resetPageSize}
                        />
                    )}

                    <p className="ml-auto text-sm text-zinc-400">
                        {totalRows} payslip{totalRows === 1 ? "" : "s"} found
                    </p>
                </div>
            </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="min-w-0 break-words text-lg font-semibold text-white">
                    {selectedStaff
                        ? `Payslips for ${selectedStaff.fullName}`
                        : "Recent payslips"}
                </h2>

                {selectedStaff && (
                    <button
                        type="button"
                        onClick={() => setPickStaffId("")}
                        className={ghostBtn}
                    >
                        Show all
                    </button>
                )}
            </div>

            {loadingRows ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center text-sm text-zinc-400">
                    Loading payslips…
                </div>
            ) : rows.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 px-4 py-12 text-center">
                        <p className="text-sm font-medium text-white">
                            {selectedStaff
                                ? `No payslip details for ${selectedStaff.fullName} in ${monthLabel(month)}`
                                : "No matching payslips found"}
                        </p>
                        <p className="mt-1 text-sm text-zinc-400">
                            {statusActive
                                ? "Try clearing the status filter."
                                : selectedStaff
                                ? "Use Create / open payslip to make one."
                                : "Try changing your filters, or select another month."}
                        </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {rows.map((row) => (
                        <div
                            key={row.id}
                            className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 md:flex-row md:items-center md:justify-between"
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

                            <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
                                <span className="text-sm font-semibold tabular-nums text-white">
                                    {formatMoney(row.netPayable)}
                                </span>

                                <StatusBadge status={row.status} />

                                <button
                                    type="button"
                                    onClick={() => void openPayslip(row.id)}
                                    disabled={busy}
                                    className={`${ghostBtn} ml-auto md:ml-0`}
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
                        onClick={() => setPage((current) => current - 1)}
                        disabled={loadingRows || page <= 1}
                        className={ghostBtn}
                    >
                        Previous
                    </button>

                    <span className="text-center text-sm text-zinc-400">
                        Page {page} of {totalPages}
                        <span className="block text-xs text-zinc-500">
                            {totalRows} total records
                        </span>
                    </span>

                    <button
                        type="button"
                        onClick={() => setPage((current) => current + 1)}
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
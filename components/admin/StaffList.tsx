
"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import StaffPayrollAmounts from "./StaffPayrollAmounts";
import ConfirmDialog from "./ConfirmDialog";

interface StaffMember {
    id: string;
    employeeId: string;
    fullName: string;
    phone: string;
    email: string | null;
    designation: string;
    joiningDate: string;
    isActive: boolean;
    salary: string | null;
    salaryType: "MONTHLY" | "DAILY";
    mustChangePassword: boolean;
}

const STAFF_PER_PAGE = 8;

type AttendanceSummary = {
    paidDays: number;
    unpaidDays: number;
    totalWorkingDays: number;
};

function getCurrentMonthIST() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).format(new Date());
}

function formatDayCount(value: number) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function getSummaryAsOfDate(month: string) {
    const currentMonth = getCurrentMonthIST();

    if (month === currentMonth) {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(new Date());
    }

    const [year, monthNumber] = month.split("-").map(Number);

    const lastDay = new Date(
        Date.UTC(year, monthNumber, 0),
    ).getUTCDate();

    return `${month}-${String(lastDay).padStart(2, "0")}`;
}

function formatSummaryMonth(month: string) {
    return new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString(
        "en-US",
        {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        },
    );
}

function formatSummaryDate(date: string) {
    return new Date(`${date}T00:00:00.000Z`).toLocaleDateString(
        "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        },
    );
}

type CreateFieldErrors = {
    fullName?: string;
    phone?: string;
    designation?: string;
    joiningDate?: string;
    email?: string;
};

function formatSalary(value: string | null) {
    if (value === null || value === "") return "—";

    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(amount);
}

function allowDigitsOnly(event: FormEvent<HTMLInputElement>) {
    event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "");
}

function allowSalaryNumbers(event: FormEvent<HTMLInputElement>) {
    let value = event.currentTarget.value.replace(/[^\d.]/g, "");

    const decimalIndex = value.indexOf(".");

    if (decimalIndex !== -1) {
        value =
            value.slice(0, decimalIndex + 1) +
            value.slice(decimalIndex + 1).replace(/\./g, "");

        const parts = value.split(".");
        value = `${parts[0]}.${(parts[1] ?? "").slice(0, 2)}`;
    }

    event.currentTarget.value = value;
}

export default function StaffList({
    staff,
}: {
    staff: StaffMember[];
}) {
    const router = useRouter();

    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState<
        "All" | "Active" | "Inactive"
    >("All");

    const [currentPage, setCurrentPage] = useState(1);
    const [expandedStaffId, setExpandedStaffId] = useState<string | null>(
        null,
    );

    // Monthly attendance summary state
    const [summaryMonth, setSummaryMonth] = useState(getCurrentMonthIST());
    const [attendanceSummary, setAttendanceSummary] =
        useState<AttendanceSummary | null>(null);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [summaryError, setSummaryError] = useState("");

    const [showCreateForm, setShowCreateForm] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [createFieldErrors, setCreateFieldErrors] =
        useState<CreateFieldErrors>({});

    const [createdCredentials, setCreatedCredentials] = useState<{
        employeeId: string;
        temporaryPassword: string;
    } | null>(null);

    const [regeneratedCredentials, setRegeneratedCredentials] = useState<{
    staffId: string;
    employeeId: string;
    temporaryPassword: string;
} | null>(null);

const [regeneratingStaffId, setRegeneratingStaffId] = useState<string | null>(
    null,
);

    const fullNameRef = useRef<HTMLInputElement>(null);
    const phoneRef = useRef<HTMLInputElement>(null);
    const designationRef = useRef<HTMLInputElement>(null);
    const joiningDateRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);

    // Load attendance summary for the expanded MONTHLY salary staff member
    useEffect(() => {
        setAttendanceSummary(null);
        setSummaryError("");

        if (!expandedStaffId) {
            setSummaryLoading(false);
            return;
        }

        const selectedStaff = staff.find(
            (member) => member.id === expandedStaffId,
        );

        if (!selectedStaff || selectedStaff.salaryType !== "MONTHLY") {
            setSummaryLoading(false);
            return;
        }

        const controller = new AbortController();

        async function loadAttendanceSummary() {
            setSummaryLoading(true);

            try {
                const response = await fetch(
                    `/api/admin/payroll/preview?month=${summaryMonth}`,
                    { signal: controller.signal },
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.error || "Unable to load attendance summary.",
                    );
                }

                const staffPayroll = result.payroll?.find(
                    (entry: {
                        staffId: string;
                        attendanceSummary?: AttendanceSummary;
                    }) => entry.staffId === expandedStaffId,
                );

                if (!staffPayroll?.attendanceSummary) {
                    throw new Error("Attendance summary not available.");
                }

                setAttendanceSummary(staffPayroll.attendanceSummary);
            } catch (error) {
                if (controller.signal.aborted) return;

                setSummaryError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load attendance summary.",
                );
            } finally {
                if (!controller.signal.aborted) {
                    setSummaryLoading(false);
                }
            }
        }

        loadAttendanceSummary();

        return () => controller.abort();
    }, [expandedStaffId, summaryMonth, staff]);

    const [editingStaffId, setEditingStaffId] = useState<string | null>(
        null,
    );

    const [isUpdating, setIsUpdating] = useState(false);
    const [deletingStaffId, setDeletingStaffId] = useState<string | null>(null);
    const [pendingDelete, setPendingDelete] = useState<{
        id: string;
        name: string;
    } | null>(null);

    function clearCreateFieldError(field: keyof CreateFieldErrors) {
        setCreateFieldErrors((current) => {
            if (!current[field]) return current;

            const updated = { ...current };
            delete updated[field];
            return updated;
        });
    }

    async function handleEditStaff(
        event: FormEvent<HTMLFormElement>,
        staffId: string,
    ) {
        event.preventDefault();

        setIsUpdating(true);

        const formData = new FormData(event.currentTarget);

        const payload = {
            fullName: String(formData.get("fullName") ?? "").trim(),
            phone: String(formData.get("phone") ?? "").trim(),
            email: String(formData.get("email") ?? "").trim(),
            designation: String(
                formData.get("designation") ?? "",
            ).trim(),
            joiningDate: String(formData.get("joiningDate") ?? ""),
            salary: String(formData.get("salary") ?? "").trim(),
            salaryType: String(
                formData.get("salaryType") ?? "MONTHLY",
            ),
        };

        try {
            const response = await fetch(`/api/admin/staff/${staffId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok) {
                toast.error(
                    typeof result.error === "string"
                        ? result.error
                        : "Unable to update staff.",
                );
                return;
            }

            setEditingStaffId(null);
            toast.success("Staff details updated successfully.");
            router.refresh();
        } catch {
            toast.error("Unable to connect. Please try again.");
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleStaffStatusChange(
        staffId: string,
        isActive: boolean,
    ) {
        setIsUpdating(true);

        try {
            const response = await fetch(`/api/admin/staff/${staffId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive }),
            });

            const result = await response.json();

            if (!response.ok) {
                toast.error(
                    typeof result.error === "string"
                        ? result.error
                        : "Unable to update staff status.",
                );
                return;
            }

            setEditingStaffId(null);
            toast.success(
                isActive
                    ? "Staff activated successfully."
                    : "Staff deactivated successfully.",
            );
            router.refresh();
        } catch {
            toast.error("Unable to connect. Please try again.");
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleDeleteStaff(staffId: string, staffName: string) {
        setDeletingStaffId(staffId);

        try {
            const response = await fetch(`/api/admin/staff/${staffId}`, {
                method: "DELETE",
            });

            const result = await response.json();

            if (!response.ok) {
                toast.error(
                    typeof result.error === "string"
                        ? result.error
                        : "Unable to delete staff.",
                );
                return;
            }

            setExpandedStaffId(null);
            setEditingStaffId(null);
            toast.success(`${staffName} deleted successfully.`);
            router.refresh();
        } catch {
            toast.error("Unable to connect. Please try again.");
        } finally {
            setDeletingStaffId(null);
        }
    }

    async function confirmDelete() {
        if (!pendingDelete) return;

        const { id, name } = pendingDelete;

        await handleDeleteStaff(id, name);
        setPendingDelete(null);
    }

    async function handleCreateStaff(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setCreateFieldErrors({});

        const errors: CreateFieldErrors = {};

        if (!fullNameRef.current?.value.trim()) {
            errors.fullName = "Full name is required.";
        }

        if (!phoneRef.current?.value.trim()) {
            errors.phone = "Phone number is required.";
        }

        if (!designationRef.current?.value.trim()) {
            errors.designation = "Designation is required.";
        }

        if (!joiningDateRef.current?.value) {
            errors.joiningDate = "Joining date is required.";
        }

        if (
            emailRef.current?.value.trim() &&
            !emailRef.current.validity.valid
        ) {
            errors.email = "Enter a valid email address.";
        }

        if (Object.keys(errors).length > 0) {
            setCreateFieldErrors(errors);
            toast.error("Please fix the highlighted fields.");

            if (errors.fullName) {
                fullNameRef.current?.focus();
            } else if (errors.phone) {
                phoneRef.current?.focus();
            } else if (errors.designation) {
                designationRef.current?.focus();
            } else if (errors.joiningDate) {
                joiningDateRef.current?.focus();
            } else if (errors.email) {
                emailRef.current?.focus();
            }

            return;
        }

        setIsCreating(true);
        setCreatedCredentials(null);

        const form = event.currentTarget;
        const formData = new FormData(form);

        const payload = {
            fullName: String(formData.get("fullName") ?? "").trim(),
            phone: String(formData.get("phone") ?? "").trim(),
            email: String(formData.get("email") ?? "").trim(),
            designation: String(
                formData.get("designation") ?? "",
            ).trim(),
            joiningDate: String(formData.get("joiningDate") ?? ""),
            salary: String(formData.get("salary") ?? "").trim(),
            salaryType: String(
                formData.get("salaryType") ?? "MONTHLY",
            ),
        };

        try {
            const response = await fetch("/api/admin/staff", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok) {
                toast.error(
                    typeof result.error === "string"
                        ? result.error
                        : "Unable to create staff.",
                );
                return;
            }

            setCreatedCredentials({
                employeeId: result.staff.employeeId,
                temporaryPassword: result.temporaryPassword,
            });

            toast.success(
                `Staff created successfully. Staff ID: ${result.staff.employeeId}`,
            );

            setShowCreateForm(false);
            form.reset();
            setCreateFieldErrors({});
            router.refresh();
        } catch {
            toast.error("Unable to connect. Please try again.");
        } finally {
            setIsCreating(false);
        }
    }

    async function handleRegenerateTemporaryPassword(
    staffId: string,
    employeeId: string,
) {
    setRegeneratingStaffId(staffId);
    setRegeneratedCredentials(null);

    try {
        const response = await fetch(
            `/api/admin/staff/${staffId}/temporary-password`,
            {
                method: "POST",
            },
        );

        const result = await response.json();

        if (!response.ok) {
            toast.error(
                typeof result.error === "string"
                    ? result.error
                    : "Unable to generate temporary password.",
            );
            router.refresh();
            return;
        }

        setRegeneratedCredentials({
            staffId,
            employeeId,
            temporaryPassword: result.temporaryPassword,
        });

        toast.success("New temporary password generated successfully.");

        router.refresh();
    } catch {
        toast.error("Unable to connect. Please try again.");
    } finally {
        setRegeneratingStaffId(null);
    }
}



    const filteredStaff = useMemo(() => {
        let result = [...staff];

        if (activeTab === "Active") {
            result = result.filter((member) => member.isActive);
        } else if (activeTab === "Inactive") {
            result = result.filter((member) => !member.isActive);
        }

        const searchText = search.toLowerCase().trim();

        if (searchText) {
            result = result.filter((member) =>
                [
                    member.employeeId,
                    member.fullName,
                    member.phone,
                    member.email,
                    member.designation,
                ]
                    .filter(Boolean)
                    .some((value) =>
                        String(value).toLowerCase().includes(searchText),
                    ),
            );
        }

        // Sort staff by Employee ID in ascending order
        result.sort((a, b) =>
            a.employeeId.localeCompare(b.employeeId, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );

        return result;
    }, [staff, search, activeTab]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredStaff.length / STAFF_PER_PAGE),
    );

    const safePage = Math.min(currentPage, totalPages);

    const paginatedStaff = filteredStaff.slice(
        (safePage - 1) * STAFF_PER_PAGE,
        safePage * STAFF_PER_PAGE,
    );

    const tabs = ["All", "Active", "Inactive"] as const;

    function handleSearchChange(value: string) {
        setSearch(value);
        setCurrentPage(1);
        setExpandedStaffId(null);
        setEditingStaffId(null);
    }

    function handleTabChange(tab: (typeof tabs)[number]) {
        setActiveTab(tab);
        setCurrentPage(1);
        setExpandedStaffId(null);
        setEditingStaffId(null);
    }

   function toggleStaffDetails(staffId: string) {
    const nextId =
        expandedStaffId === staffId ? null : staffId;

    setExpandedStaffId(nextId);
    setEditingStaffId(null);
    setRegeneratedCredentials(null);
}

    function openStaffEdit(staffId: string) {
        setExpandedStaffId(staffId);
        setEditingStaffId(staffId);
    }

    return (
        <>
            <ConfirmDialog
                open={pendingDelete !== null}
                tone="danger"
                title="Delete staff member?"
                message={
                    <>
                        <p>
                            Are you sure you want to permanently delete{" "}
                            <strong className="text-white">
                                {pendingDelete?.name}
                            </strong>
                            ?
                        </p>
                        <p>
                            All attendance, leave and payroll records associated
                            with this staff member will also be deleted. This
                            action cannot be undone.
                        </p>
                    </>
                }
                confirmLabel="Delete"
                loadingLabel="Deleting..."
                loading={deletingStaffId !== null}
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
            />

            {/* Search and Add Staff */}
            <div className="sticky top-16 z-30 -mx-4 mb-6 flex flex-col gap-3 bg-zinc-950/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:flex-row sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
                <input
                    type="text"
                    placeholder="Search staff..."
                    value={search}
                    onChange={(event) =>
                        handleSearchChange(event.target.value)
                    }
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-white outline-none placeholder:text-zinc-500 focus:border-emerald-500 md:max-w-md"
                />

                <button
                    type="button"
                    onClick={() => {
                        setShowCreateForm((current) => !current);
                        setCreateFieldErrors({});
                    }}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
                >
                    {showCreateForm ? "Close Form" : "+ Add Staff"}
                </button>
            </div>

            {/* Created Credentials */}
            {createdCredentials && (
                <div className="mb-6 rounded-2xl border border-emerald-800 bg-emerald-950/30 p-5">
                    <h2 className="font-semibold text-emerald-300">
                        Staff created successfully
                    </h2>

                    <p className="mt-2 text-sm text-zinc-300">
                        Share these login details with the staff member.
                        The temporary password will not be shown again here.
                    </p>

                    <div className="mt-4 space-y-3 text-sm">
                        <p className="text-zinc-300">
                            Staff ID:{" "}
                            <span className="font-mono text-white">
                                {createdCredentials.employeeId}
                            </span>
                        </p>

                        <p className="text-zinc-300">
                            Temporary password:{" "}
                            <span className="break-all font-mono text-white">
                                {createdCredentials.temporaryPassword}
                            </span>
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setCreatedCredentials(null)}
                        className="mt-4 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900"
                    >
                        Hide credentials
                    </button>
                </div>
            )}

            {/* Create Staff Form */}
            {showCreateForm && (
                <form
                    onSubmit={handleCreateStaff}
                    noValidate
                    className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                >
                    <h2 className="mb-5 text-lg font-semibold text-white">
                        Add New Staff
                    </h2>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="text-sm text-zinc-300">
                            Full name *
                            <input
                                ref={fullNameRef}
                                name="fullName"
                                required
                                maxLength={100}
                                onChange={() =>
                                    clearCreateFieldError("fullName")
                                }
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            />
                            {createFieldErrors.fullName && (
                                <p className="mt-1 text-xs text-red-400">
                                    {createFieldErrors.fullName}
                                </p>
                            )}
                        </label>

                        <label className="text-sm text-zinc-300">
                            Phone *
                            <input
                                ref={phoneRef}
                                name="phone"
                                type="tel"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                required
                                maxLength={30}
                                onInput={allowDigitsOnly}
                                onChange={() =>
                                    clearCreateFieldError("phone")
                                }
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            />
                            {createFieldErrors.phone && (
                                <p className="mt-1 text-xs text-red-400">
                                    {createFieldErrors.phone}
                                </p>
                            )}
                        </label>

                        <label className="text-sm text-zinc-300">
                            Email
                            <input
                                ref={emailRef}
                                name="email"
                                type="email"
                                maxLength={254}
                                onChange={() =>
                                    clearCreateFieldError("email")
                                }
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            />
                            {createFieldErrors.email && (
                                <p className="mt-1 text-xs text-red-400">
                                    {createFieldErrors.email}
                                </p>
                            )}
                        </label>

                        <label className="text-sm text-zinc-300">
                            Designation *
                            <input
                                ref={designationRef}
                                name="designation"
                                required
                                maxLength={100}
                                onChange={() =>
                                    clearCreateFieldError("designation")
                                }
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            />
                            {createFieldErrors.designation && (
                                <p className="mt-1 text-xs text-red-400">
                                    {createFieldErrors.designation}
                                </p>
                            )}
                        </label>

                        <label className="text-sm text-zinc-300">
                            Joining date *
                            <input
                                ref={joiningDateRef}
                                name="joiningDate"
                                type="date"
                                required
                                onChange={() =>
                                    clearCreateFieldError("joiningDate")
                                }
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none [color-scheme:dark] focus:border-emerald-500"
                            />
                            {createFieldErrors.joiningDate && (
                                <p className="mt-1 text-xs text-red-400">
                                    {createFieldErrors.joiningDate}
                                </p>
                            )}
                        </label>

                        <label className="text-sm text-zinc-300">
                            Salary
                            <input
                                name="salary"
                                type="text"
                                inputMode="decimal"
                                onInput={allowSalaryNumbers}
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Salary type
                            <select
                                name="salaryType"
                                defaultValue="MONTHLY"
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                            >
                                <option value="MONTHLY">Monthly</option>
                                <option value="DAILY">Daily</option>
                            </select>
                        </label>
                    </div>

                    <button
                        type="submit"
                        disabled={isCreating}
                        className="mt-5 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isCreating ? "Creating..." : "Create Staff"}
                    </button>
                </form>
            )}

            {/* Staff Filters */}
            <div className="mb-6 flex gap-3 overflow-x-auto pb-2">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        onClick={() => handleTabChange(tab)}
                        className={`whitespace-nowrap rounded-full px-5 py-2 text-sm font-medium transition ${
                            activeTab === tab
                                ? "bg-emerald-500 text-zinc-950"
                                : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                        }`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-400">
                <span>{filteredStaff.length} Staff Found</span>

                {filteredStaff.length > 0 && (
                    <span>
                        Showing {(safePage - 1) * STAFF_PER_PAGE + 1}–
                        {Math.min(
                            safePage * STAFF_PER_PAGE,
                            filteredStaff.length,
                        )}
                    </span>
                )}
            </div>

            {/* Staff Cards - One Below Another */}
            {paginatedStaff.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                    {paginatedStaff.map((member) => {
                        const isExpanded = expandedStaffId === member.id;
                        const isEditing = editingStaffId === member.id;

                        return (
                            <div
                                key={member.id}
                                className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60"
                            >
                                {/* Compact Staff Details */}
                                <button
                                    type="button"
                                    onClick={() =>
                                        toggleStaffDetails(member.id)
                                    }
                                    aria-expanded={isExpanded}
                                    className="flex w-full items-center justify-between gap-3 p-5 text-left transition hover:bg-zinc-800/50"
                                >
                                    <div className="min-w-0">
                                        <h2 className="truncate text-lg font-semibold text-white">
                                            {member.fullName}
                                        </h2>

                                        <p className="mt-1 text-sm text-zinc-400">
                                            {member.designation}
                                        </p>

                                        <p className="mt-2 font-mono text-xs text-zinc-500">
                                            {member.employeeId}
                                        </p>
                                    </div>

                                    <span
                                        className={`shrink-0 text-lg text-zinc-400 transition-transform ${
                                            isExpanded ? "rotate-180" : ""
                                        }`}
                                    >
                                        ▾
                                    </span>
                                </button>

                                {/* Outer Layer Actions - Always Visible */}
                                <div className="flex flex-wrap gap-2 border-t border-zinc-800 px-5 py-3">
                                    <button
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={() =>
                                            openStaffEdit(member.id)
                                        }
                                        className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={() =>
                                            handleStaffStatusChange(
                                                member.id,
                                                !member.isActive,
                                            )
                                        }
                                        className={`rounded-lg border px-4 py-2 text-sm transition disabled:opacity-50 ${
                                            member.isActive
                                                ? "border-red-900/70 text-red-300 hover:bg-red-950/40"
                                                : "border-emerald-900/70 text-emerald-300 hover:bg-emerald-950/40"
                                        }`}
                                    >
                                        {member.isActive
                                            ? "Deactivate"
                                            : "Activate"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={
                                            isUpdating ||
                                            deletingStaffId !== null
                                        }
                                        onClick={() =>
                                            setPendingDelete({
                                                id: member.id,
                                                name: member.fullName,
                                            })
                                        }
                                        className="rounded-lg border border-red-900/70 px-4 py-2 text-sm text-red-300 transition hover:bg-red-950/40 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {deletingStaffId === member.id
                                            ? "Deleting..."
                                            : "Delete"}
                                    </button>
                                </div>

                                {/* Expanded Staff Details */}
                                {isExpanded && (
                                    <div className="border-t border-zinc-800 px-5 pb-5 pt-4">
                                        {!isEditing && (
                                            <div className="space-y-3 text-sm">
                                                <p className="flex flex-wrap justify-between gap-2">
                                                    <span className="text-zinc-500">
                                                        Status
                                                    </span>

                                                    <span
                                                        className={
                                                            member.isActive
                                                                ? "font-medium text-emerald-400"
                                                                : "font-medium text-zinc-400"
                                                        }
                                                    >
                                                        {member.isActive
                                                            ? "Active"
                                                            : "Inactive"}
                                                    </span>
                                                </p>

                                                <p className="flex flex-wrap justify-between gap-2">
                                                    <span className="text-zinc-500">
                                                        Phone
                                                    </span>

                                                    <span className="text-zinc-200">
                                                        {member.phone}
                                                    </span>
                                                </p>

                                                <p className="flex flex-wrap justify-between gap-2">
                                                    <span className="text-zinc-500">
                                                        Email
                                                    </span>

                                                    <span className="break-all text-right text-zinc-200">
                                                        {member.email || "—"}
                                                    </span>
                                                </p>

                                                <p className="flex flex-wrap justify-between gap-2">
                                                    <span className="text-zinc-500">
                                                        Joining Date
                                                    </span>

                                                    <span className="text-zinc-200">
                                                        {new Date(
                                                            member.joiningDate,
                                                        ).toLocaleDateString(
                                                            "en-IN",
                                                        )}
                                                    </span>
                                                </p>

                                                <p className="flex flex-wrap justify-between gap-2">
                                                    <span className="text-zinc-500">
                                                        Password Status
                                                    </span>

                                                    <span
                                                        className={
                                                            member.mustChangePassword
                                                                ? "font-medium text-amber-400"
                                                                : "font-medium text-emerald-400"
                                                        }
                                                    >
                                                        {member.mustChangePassword
                                                            ? "Not Changed"
                                                            : "Password Changed"}
                                                    </span>
                                                
</p>

{member.mustChangePassword && (
    <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
        <p className="text-sm font-medium text-amber-300">
            Temporary Password
        </p>

        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            This staff member has not changed their temporary password yet.
            You can generate a new one if required.
        </p>

        <button
            type="button"
            disabled={regeneratingStaffId === member.id}
            onClick={() =>
                handleRegenerateTemporaryPassword(
                    member.id,
                    member.employeeId,
                )
            }
            className="mt-3 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
            {regeneratingStaffId === member.id
                ? "Generating..."
                : "Generate Temporary Password"}
        </button>

        {regeneratedCredentials?.staffId === member.id && (
            <div className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                <p className="text-xs font-medium text-emerald-400">
                    New temporary password generated
                </p>

                <p className="mt-3 text-xs text-zinc-400">
                    Employee ID
                </p>
                <p className="mt-1 font-mono text-sm text-white">
                    {regeneratedCredentials.employeeId}
                </p>

                <p className="mt-3 text-xs text-zinc-400">
                    Temporary Password
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                    <code className="break-all rounded-lg bg-zinc-900 px-3 py-2 text-sm text-emerald-300">
                        {regeneratedCredentials.temporaryPassword}
                    </code>

                    <button
                        type="button"
                        onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(
                                    regeneratedCredentials.temporaryPassword,
                                );
                                toast.success("Password copied!");
                            } catch {
                                toast.error("Unable to copy password.");
                            }
                        }}
                        className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                    >
                        Copy
                    </button>
                </div>

                <p className="mt-3 text-xs text-zinc-500">
                    Share this password securely with the staff member.
                    It will not be displayed again after you close this
                    staff details section.
                </p>
            </div>
        )}
    </div>
)}

{/* Existing Salary Details */}

                                                <div className="border-t border-zinc-800 pt-3">
                                                    <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                                                        Salary Details
                                                    </p>

                                                    <div className="mt-3 space-y-3">
                                                        <p className="flex flex-wrap justify-between gap-2">
                                                            <span className="text-zinc-500">
                                                                Salary Type
                                                            </span>

                                                            <span className="text-zinc-200">
                                                                {member.salaryType ===
                                                                "MONTHLY"
                                                                    ? "Monthly"
                                                                    : "Daily"}
                                                            </span>
                                                        </p>

                                                        <p className="flex flex-wrap justify-between gap-2">
                                                            <span className="text-zinc-500">
                                                                Original Salary
                                                            </span>

                                                            <span className="font-semibold text-white">
                                                                {formatSalary(
                                                                    member.salary,
                                                                )}
                                                            </span>
                                                        </p>
                                                    </div>
                                                </div>

                                               
{/* Monthly Attendance Summary */}
{member.salaryType === "MONTHLY" && (
    <div className="border-t border-zinc-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                Monthly Attendance Summary
            </p>

           
<input
    type="month"
    value={summaryMonth}
    max={getCurrentMonthIST()}
    onChange={(event) =>
        setSummaryMonth(event.target.value)
    }
    style={{ colorScheme: "light" }}
    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 outline-none transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
/>

        </div>

        {summaryLoading ? (
            <p className="mt-4 text-sm text-zinc-400">
                Loading attendance summary...
            </p>
        ) : summaryError ? (
            <p className="mt-4 text-sm text-red-400">
                {summaryError}
            </p>
        ) : attendanceSummary ? (
            <div className="mt-4 rounded-2xl border border-zinc-700 bg-zinc-950/60 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-white">
                        {formatSummaryMonth(summaryMonth)}
                    </h3>

                    <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-semibold text-blue-300">
                        As of{" "}
                        {new Intl.DateTimeFormat("en-US", {
                            month: "short",
                            day: "numeric",
                            timeZone: "UTC",
                        }).format(
                            new Date(
                                `${getSummaryAsOfDate(summaryMonth)}T00:00:00.000Z`,
                            ),
                        )}
                    </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6">
                    <div>
                        <p className="text-sm text-zinc-400">
                            Paid Days
                        </p>
                        <p className="mt-1 text-3xl font-bold text-emerald-400">
                            {formatDayCount(attendanceSummary.paidDays)}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-zinc-400">
                            Unpaid Days
                        </p>
                        <p className="mt-1 text-3xl font-bold text-red-400">
                            {formatDayCount(attendanceSummary.unpaidDays)}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-zinc-400">
                            Total Working Days
                        </p>
                        <p className="mt-1 text-3xl font-bold text-white">
                            {formatDayCount(
                                attendanceSummary.totalWorkingDays,
                            )}
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                            Full month
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-zinc-400">
                            Joining Date
                        </p>
                        <p className="mt-1 text-lg font-bold text-white">
                            {formatSummaryDate(
                                member.joiningDate.slice(0, 10),
                            )}
                        </p>
                    </div>
                </div>

                <div className="mt-5 border-t border-zinc-800 pt-4">
                    <p className="text-sm leading-relaxed text-zinc-400">
                        Paid and unpaid days are calculated{" "}
                        {summaryMonth === getCurrentMonthIST()
                            ? `only up to ${formatSummaryDate(
                                  getSummaryAsOfDate(summaryMonth),
                              )}.`
                            : `for the complete month of ${formatSummaryMonth(
                                  summaryMonth,
                              )}.`}{" "}
                        Future dates are not counted as absent.
                    </p>
                </div>
            </div>
        ) : null}
     </div>
     )}
         </div>
          )}
                                    {/*Edit Staff Form */}
                                        {isEditing && (
                                            <form
                                                onSubmit={(event) =>
                                                    handleEditStaff(
                                                        event,
                                                        member.id,
                                                    )
                                                }
                                                className="space-y-4"
                                            >
                                                <h3 className="text-base font-semibold text-white">
                                                    Edit Staff Details
                                                </h3>

                                                <label className="block text-sm text-zinc-300">
                                                    Full name *
                                                    <input
                                                        name="fullName"
                                                        required
                                                        maxLength={100}
                                                        defaultValue={
                                                            member.fullName
                                                        }
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Phone *
                                                    <input
                                                        name="phone"
                                                        type="tel"
                                                        inputMode="numeric"
                                                        pattern="[0-9]*"
                                                        required
                                                        maxLength={30}
                                                        defaultValue={
                                                            member.phone
                                                        }
                                                        onInput={allowDigitsOnly}
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Email
                                                    <input
                                                        name="email"
                                                        type="email"
                                                        maxLength={254}
                                                        defaultValue={
                                                            member.email ?? ""
                                                        }
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Designation *
                                                    <input
                                                        name="designation"
                                                        required
                                                        maxLength={100}
                                                        defaultValue={
                                                            member.designation
                                                        }
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Joining date *
                                                    <input
                                                        name="joiningDate"
                                                        type="date"
                                                        required
                                                        defaultValue={member.joiningDate.slice(
                                                            0,
                                                            10,
                                                        )}
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none [color-scheme:dark] focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Salary
                                                    <input
                                                        name="salary"
                                                        type="text"
                                                        inputMode="decimal"
                                                        defaultValue={
                                                            member.salary ?? ""
                                                        }
                                                        onInput={allowSalaryNumbers}
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    />
                                                </label>

                                                <label className="block text-sm text-zinc-300">
                                                    Salary type
                                                    <select
                                                        name="salaryType"
                                                        defaultValue={
                                                            member.salaryType
                                                        }
                                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
                                                    >
                                                        <option value="MONTHLY">
                                                            Monthly
                                                        </option>
                                                        <option value="DAILY">
                                                            Daily
                                                        </option>
                                                    </select>
                                                </label>

                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="submit"
                                                        disabled={isUpdating}
                                                        className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-50"
                                                    >
                                                        {isUpdating
                                                            ? "Saving..."
                                                            : "Save changes"}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={isUpdating}
                                                        onClick={() => {
                                                            setEditingStaffId(
                                                                null,
                                                            );
                                                        }}
                                                        className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 disabled:opacity-50"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="py-16 text-center text-zinc-500">
                    No staff found.
                </div>
            )}

            {/* Staff Pagination */}
            {filteredStaff.length > STAFF_PER_PAGE && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-zinc-500">
                        Page {safePage} of {totalPages}
                    </p>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={safePage === 1}
                            onClick={() => {
                                setCurrentPage(safePage - 1);
                                setExpandedStaffId(null);
                                setEditingStaffId(null);
                            }}
                            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Previous
                        </button>

                        <button
                            type="button"
                            disabled={safePage === totalPages}
                            onClick={() => {
                                setCurrentPage(safePage + 1);
                                setExpandedStaffId(null);
                                setEditingStaffId(null);
                            }}
                            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}

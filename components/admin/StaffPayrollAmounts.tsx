"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

type PayrollStaff = {
    staffId: string;
    employeeId: string;
    fullName: string;
    designation: string | null;
    isActive: boolean;
    salary: string | null;
    salaryType: "MONTHLY" | "DAILY";
    finalSalary: number;
    basicSalary: number;
    paidLeave: number;
    unpaidLeave: number;
    deductions: number;
};

type PayrollResponse = {
    month: string;
    payroll: PayrollStaff[];
};

const ITEMS_PER_PAGE = 7;

function getCurrentMonthIST() {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;

    return `${year}-${month}`;
}

function formatAmount(amount: number) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(amount);
}

export default function StaffPayrollAmounts() {
    const [month, setMonth] = useState(getCurrentMonthIST);
    const [search, setSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

    const [data, setData] = useState<PayrollResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadPayroll() {
            setLoading(true);
            setError("");

            try {
                const response = await fetch(
                    `/api/admin/payroll/preview?month=${month}`,
                    { signal: controller.signal },
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || "Unable to load payroll.");
                }

                setData(result);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                const message =
                    err instanceof Error
                        ? err.message
                        : "Unable to load payroll.";

                setError(message);
                toast.error(message, { toastId: "payroll-load-error" });
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadPayroll();

        return () => controller.abort();
    }, [month]);

    const filteredPayroll = useMemo(() => {
        const payroll = [...(data?.payroll ?? [])];

        // Employee ID ascending order, with numeric-aware comparison.
        payroll.sort((a, b) =>
            a.employeeId.localeCompare(b.employeeId, undefined, {
                numeric: true,
                sensitivity: "base",
            }),
        );

        const searchText = search.trim().toLowerCase();

        if (!searchText) return payroll;

        return payroll.filter(
            (staff) =>
                staff.fullName.toLowerCase().includes(searchText) ||
                staff.employeeId.toLowerCase().includes(searchText),
        );
    }, [data, search]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredPayroll.length / ITEMS_PER_PAGE),
    );

    const safePage = Math.min(currentPage, totalPages);

    const paginatedPayroll = filteredPayroll.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE,
    );

    function handleMonthChange(value: string) {
        if (!value) return;

        setMonth(value);
        setCurrentPage(1);
    }

    function handleSearchChange(value: string) {
        setSearch(value);
        setCurrentPage(1);
    }

    // Shared by the card and table layouts.
    const typeLabel = (staff: PayrollStaff) =>
        staff.salaryType === "MONTHLY" ? "Monthly" : "Daily";

    const originalSalary = (staff: PayrollStaff) =>
        staff.salary !== null ? formatAmount(Number(staff.salary)) : "—";

    const statusBadge = (staff: PayrollStaff) => (
        <span className={staff.isActive ? "text-emerald-400" : "text-zinc-500"}>
            {staff.isActive ? "Active" : "Inactive"}
        </span>
    );

    const pageButton =
        "flex-1 rounded-lg border border-zinc-700 px-4 py-2.5 text-sm text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:py-2";

    return (
        <section className="mb-6 min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-white">
                        Monthly Salary
                    </h2>
                    <p className="text-sm text-zinc-400">
                        Staff-wise salary calculation
                    </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="w-full sm:w-auto">
                        <label
                            htmlFor="payroll-month"
                            className="mb-2 block text-xs font-medium text-zinc-400"
                        >
                            Select Month
                        </label>
                        <input
                            id="payroll-month"
                            type="month"
                            value={month}
                            onChange={(event) =>
                                handleMonthChange(event.target.value)
                            }
                            className="w-full min-w-0 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base text-white outline-none [color-scheme:dark] focus:border-emerald-500 sm:w-52 sm:text-sm"
                        />
                    </div>

                    <div className="w-full sm:flex-1">
                        <label
                            htmlFor="payroll-search"
                            className="mb-2 block text-xs font-medium text-zinc-400"
                        >
                            Search Staff
                        </label>
                        <input
                            id="payroll-search"
                            type="text"
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Search by name or employee ID..."
                            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base text-white outline-none placeholder:text-zinc-500 focus:border-emerald-500 sm:text-sm"
                        />
                    </div>
                </div>
            </div>

            {loading && (
                <p className="py-6 text-center text-sm text-zinc-400">
                    Calculating salaries...
                </p>
            )}

            {!loading && error && (
                <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                    {error}
                </p>
            )}

            {!loading && !error && data && (
                <>
                    {filteredPayroll.length === 0 ? (
                        <p className="py-8 text-center text-sm text-zinc-400">
                            {data.payroll.length === 0
                                ? "No staff members found."
                                : "No staff matching your search."}
                        </p>
                    ) : (
                        <>
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                                <span>{filteredPayroll.length} staff found</span>
                                <span>
                                    Showing{" "}
                                    {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                                    {Math.min(
                                        safePage * ITEMS_PER_PAGE,
                                        filteredPayroll.length,
                                    )}
                                </span>
                            </div>

                            {/* Mobile and tablet cards */}
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
                                {paginatedPayroll.map((staff) => (
                                    <div
                                        key={staff.staffId}
                                        className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 text-sm"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="break-words font-medium text-white">
                                                    {staff.fullName}
                                                </p>
                                                <p className="text-xs text-zinc-500">
                                                    {staff.employeeId}
                                                </p>
                                            </div>
                                            {statusBadge(staff)}
                                        </div>

                                        <dl className="mt-3 space-y-2 border-t border-zinc-800 pt-3">
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-zinc-400">Salary Type</dt>
                                                <dd className="text-zinc-300">{typeLabel(staff)}</dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-zinc-400">Original Salary</dt>
                                                <dd className="text-zinc-300">{originalSalary(staff)}</dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-zinc-400">Salary Amount</dt>
                                                <dd className="font-semibold text-white">
                                                    {formatAmount(staff.finalSalary)}
                                                </dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-zinc-400">Deductions</dt>
                                                <dd className="text-red-400">
                                                    {formatAmount(staff.deductions)}
                                                </dd>
                                            </div>
                                        </dl>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 lg:block">
                                <table className="w-full min-w-[750px] text-left text-sm">
                                    <thead className="bg-zinc-950/80">
                                        <tr className="border-b border-zinc-800 text-zinc-400">
                                            <th className="px-3 py-3 font-medium">Staff</th>
                                            <th className="px-3 py-3 font-medium">Salary Type</th>
                                            <th className="px-3 py-3 text-right font-medium">Original Salary</th>
                                            <th className="px-3 py-3 text-right font-medium">Salary Amount</th>
                                            <th className="px-3 py-3 text-right font-medium">Deductions</th>
                                            <th className="px-3 py-3 text-center font-medium">Status</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {paginatedPayroll.map((staff) => (
                                            <tr
                                                key={staff.staffId}
                                                className="border-b border-zinc-800/80 last:border-0 hover:bg-zinc-800/30"
                                            >
                                                <td className="px-3 py-3">
                                                    <p className="font-medium text-white">{staff.fullName}</p>
                                                    <p className="text-xs text-zinc-500">{staff.employeeId}</p>
                                                </td>
                                                <td className="px-3 py-3 text-zinc-300">{typeLabel(staff)}</td>
                                                <td className="px-3 py-3 text-right font-medium text-zinc-300">
                                                    {originalSalary(staff)}
                                                </td>
                                                <td className="px-3 py-3 text-right font-semibold text-white">
                                                    {formatAmount(staff.finalSalary)}
                                                </td>
                                                <td className="px-3 py-3 text-right text-red-400">
                                                    {formatAmount(staff.deductions)}
                                                </td>
                                                <td className="px-3 py-3 text-center">{statusBadge(staff)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-center text-xs text-zinc-500">
                                        Page {safePage} of {totalPages}
                                    </p>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={safePage === 1}
                                            onClick={() => setCurrentPage(safePage - 1)}
                                            className={pageButton}
                                        >
                                            Previous
                                        </button>
                                        <button
                                            type="button"
                                            disabled={safePage === totalPages}
                                            onClick={() => setCurrentPage(safePage + 1)}
                                            className={pageButton}
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </section>
    );
}
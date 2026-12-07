
"use client";

import { useEffect, useState } from "react";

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
                    throw new Error(
                        result.error || "Unable to load payroll.",
                    );
                }

                setData(result);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load payroll.",
                );
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadPayroll();

        return () => controller.abort();
    }, [month]);

    return (
        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                        Monthly Salary
                    </h2>
                    <p className="text-sm text-gray-500">
                        Staff-wise salary calculation
                    </p>
                </div>

                <input
                    type="month"
                    value={month}
                    onChange={(event) => setMonth(event.target.value)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
            </div>

            {loading && (
                <p className="py-6 text-center text-sm text-gray-500">
                    Calculating salaries...
                </p>
            )}

            {!loading && error && (
                <p className="py-4 text-sm text-red-600">{error}</p>
            )}

            {!loading && !error && data && (
                <>
                    {data.payroll.length === 0 ? (
                        <p className="py-6 text-center text-sm text-gray-500">
                            No staff members found.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[750px] text-left text-sm">
                                <thead>
                                    <tr className="border-b border-gray-200 text-gray-500">
                                        <th className="px-3 py-3 font-medium">
                                            Staff
                                        </th>
                                        <th className="px-3 py-3 font-medium">
                                            Salary Type
                                        </th>
                                        <th className="px-3 py-3 text-right font-medium">
                                            Original Salary
                                        </th>
                                        <th className="px-3 py-3 text-right font-medium">
                                            Salary Amount
                                        </th>
                                        <th className="px-3 py-3 text-right font-medium">
                                            Deductions
                                        </th>
                                        <th className="px-3 py-3 text-center font-medium">
                                            Status
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {data.payroll.map((staff) => (
                                        <tr
                                            key={staff.staffId}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-3">
                                                <p className="font-medium text-gray-900">
                                                    {staff.fullName}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {staff.employeeId}
                                                </p>
                                            </td>

                                            <td className="px-3 py-3 text-gray-600">
                                                {staff.salaryType === "MONTHLY"
                                                    ? "Monthly"
                                                    : "Daily"}
                                            </td>

                                            <td className="px-3 py-3 text-right font-medium text-gray-700">
                                                {staff.salary !== null
                                                    ? formatAmount(Number(staff.salary))
                                                    : "—"}
                                            </td>

                                            <td className="px-3 py-3 text-right font-semibold text-gray-900">
                                                {formatAmount(staff.finalSalary)}
                                            </td>

                                            <td className="px-3 py-3 text-right text-red-600">
                                                {formatAmount(staff.deductions)}
                                            </td>

                                            <td className="px-3 py-3 text-center">
                                                <span
                                                    className={
                                                        staff.isActive
                                                            ? "text-green-700"
                                                            : "text-gray-500"
                                                    }
                                                >
                                                    {staff.isActive
                                                        ? "Active"
                                                        : "Inactive"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

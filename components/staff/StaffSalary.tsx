
"use client";

import { useEffect, useRef, useState } from "react";
import {
    SplitStatCard,
    StatCard,
    bento,
    bigNum,
    card,
    display,
    label,
} from "./ui";

type SalaryData = {
    salaryType: "MONTHLY" | "DAILY";
    originalSalary: number | null;
    finalSalary: number;
    counts: {
        present: number;
        absent: number;
        paidHalfDay: number;
        unpaidHalfDay: number;
        paidLeaveDays: number;
        unpaidLeaveDays: number;
    };
    attendanceSummary: {
        paidDays: number;
        unpaidDays: number;
        totalWorkingDays: number;
    };
    summaryAsOfDate: string;
    joiningDate: string;
    monthLabel: string;
};

type Props = SalaryData & {
    salaryHistory: {
        effectiveFromMonth: string;
        salary: number | null;
        salaryType: "MONTHLY" | "DAILY";
    }[];
};

function getCurrentMonthIST() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;

    return `${year}-${month}`;
}

function getMonthOptions(joiningDate: string, currentMonth: string) {
    const start = new Date(`${joiningDate.slice(0, 7)}-01T00:00:00.000Z`);
    const end = new Date(`${currentMonth}-01T00:00:00.000Z`);

    const months: string[] = [];

    while (start <= end) {
        months.push(
            `${start.getUTCFullYear()}-${String(
                start.getUTCMonth() + 1,
            ).padStart(2, "0")}`,
        );

        start.setUTCMonth(start.getUTCMonth() + 1);
    }

    return months.reverse();
}

/* Paise are shown only when there are any. */
function formatAmount(amount: number) {
    const digits = Number.isInteger(amount) ? 0 : 2;

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(amount);
}

function formatSummaryDate(date: string) {
    // API may return either YYYY-MM-DD or a full ISO date-time string.
    // Normalize both formats to YYYY-MM-DD before formatting.
    const dateOnly = date.slice(0, 10);

    return new Date(`${dateOnly}T00:00:00.000Z`).toLocaleDateString(
        "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        },
    );
}

function formatHistoryMonth(date: string) {
    return new Date(`${date.slice(0, 7)}-01T00:00:00.000Z`).toLocaleDateString(
        "en-IN",
        {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        },
    );
}

function formatDayCount(value: number) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const moneyCard = `${card} min-w-0 justify-between`;
const moneyNum = `${bigNum} break-words tabular-nums !text-[clamp(17px,5.4vw,22px)] min-[900px]:!text-[clamp(18px,2vw,28px)]`;
const typeNum = `${bigNum} break-words !text-[clamp(20px,6.4vw,28px)] min-[900px]:!text-[clamp(26px,2.6vw,38px)]`;

const splitSlot =
    "col-span-1 min-w-0 [&>*]:h-full [&>*]:w-full";

const tile =
    "flex min-w-0 flex-col justify-between rounded-[10px] border border-white/5 bg-[var(--sp-s2)] px-3 py-2.5";

export default function StaffSalary({
    salaryHistory,
    salaryType,
    originalSalary,
    finalSalary,
    counts,
    attendanceSummary,
    summaryAsOfDate,
    joiningDate,
    monthLabel,
}: Props) {
    const currentMonth = getCurrentMonthIST();

    const [selectedMonth, setSelectedMonth] = useState(currentMonth);

    const [salaryData, setSalaryData] = useState<SalaryData>({
        salaryType,
        originalSalary,
        finalSalary,
        counts,
        attendanceSummary,
        summaryAsOfDate,
        joiningDate,
        monthLabel,
    });

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

   const initialData = useRef<SalaryData>({
    salaryType,
    originalSalary,
    finalSalary,
    counts,
    attendanceSummary,
    summaryAsOfDate,
    joiningDate,
    monthLabel,
});

    const monthOptions = getMonthOptions(joiningDate, currentMonth);

    useEffect(() => {
        if (selectedMonth === currentMonth) {
    setSalaryData(initialData.current);
    setIsLoading(false);
    setError("");
    return;
}

        const controller = new AbortController();

        async function loadSalary() {
            setIsLoading(true);
            setError("");

            try {
                const response = await fetch(
                    `/api/staff/salary?month=${encodeURIComponent(selectedMonth)}`,
                    {
                        method: "GET",
                        cache: "no-store",
                        signal: controller.signal,
                    },
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result?.error || "Unable to load salary details.",
                    );
                }

                setSalaryData(result);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load salary details.",
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }

        loadSalary();

        return () => controller.abort();
   }, [selectedMonth, currentMonth]);

    const {
        salaryType: selectedSalaryType,
        originalSalary: selectedOriginalSalary,
        finalSalary: selectedFinalSalary,
        counts: selectedCounts,
        attendanceSummary: selectedAttendanceSummary,
        summaryAsOfDate: selectedSummaryAsOfDate,
        joiningDate: selectedJoiningDate,
        monthLabel: selectedMonthLabel,
    } = salaryData;

    const isMonthly = selectedSalaryType === "MONTHLY";

    const hasBase =
        isMonthly &&
        selectedOriginalSalary !== null &&
        selectedOriginalSalary > 0;

    const percent = hasBase
        ? Math.round(
              (selectedFinalSalary / (selectedOriginalSalary as number)) * 100,
          )
        : null;

    const ringPercent =
        percent === null ? 0 : Math.min(100, Math.max(0, percent));

    const difference = hasBase
        ? (selectedOriginalSalary as number) - selectedFinalSalary
        : null;

    return (
        <>
            {/* Month selector */}
            <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <div className={label}>Salary month</div>
                    <div className="mt-1 text-sm text-[var(--sp-mu)]">
                        Select a month to view salary details
                    </div>
                </div>

                <div className="flex min-w-0 items-center gap-2">
                    <select
                        value={selectedMonth}
                        onChange={(event) =>
                            setSelectedMonth(event.target.value)
                        }
                        disabled={isLoading}
                        aria-label="Select salary month"
                        className="min-w-0 max-w-full rounded-xl border border-white/10 bg-[var(--sp-s2)] px-3 py-2.5 text-sm font-semibold text-[var(--sp-tx)] outline-none transition-colors focus:border-[var(--sp-y)] disabled:cursor-wait disabled:opacity-60"
                    >
                        {monthOptions.map((month) => (
                            <option key={month} value={month}>
                                {formatHistoryMonth(month)}
                                {month === currentMonth ? " · Current" : ""}
                            </option>
                        ))}
                    </select>

                    {selectedMonth === currentMonth && (
                        <span className="shrink-0 rounded-full border border-[#4A4122] bg-[#23211A] px-2.5 py-1 text-xs font-medium text-[var(--sp-y)]">
                            Current
                        </span>
                    )}
                </div>
            </div>

            {isLoading && (
                <div
                    className="mb-3 rounded-xl border border-white/10 bg-[var(--sp-s2)] px-4 py-3 text-sm text-[var(--sp-mu)]"
                    role="status"
                >
                    Loading salary details...
                </div>
            )}

            {error && (
                <div
                    className="mb-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400"
                    role="alert"
                >
                    {error}
                </div>
            )}

            <div className={bento}>
                {/* Payable this month */}
                <div
                    className={`${card} border !border-[#4A4122] col-span-2 min-w-0 justify-center bg-gradient-to-br from-[var(--sp-s)] to-[#23211A] min-[900px]:row-span-2`}
                >
                    <div className="flex flex-wrap items-center gap-4 min-[900px]:gap-7">
                        {percent !== null && (
                            <svg
                                viewBox="0 0 190 190"
                                role="img"
                                aria-label={`${percent} percent of original salary payable`}
                                className="h-[84px] w-[84px] shrink-0 min-[480px]:h-[104px] min-[480px]:w-[104px] min-[900px]:h-[170px] min-[900px]:w-[170px]"
                            >
                                <circle
                                    cx="95"
                                    cy="95"
                                    r={RADIUS}
                                    fill="none"
                                    stroke="var(--sp-s2)"
                                    strokeWidth="14"
                                />

                                {ringPercent > 0 && (
                                    <circle
                                        cx="95"
                                        cy="95"
                                        r={RADIUS}
                                        fill="none"
                                        stroke="var(--sp-y)"
                                        strokeWidth="14"
                                        strokeLinecap="round"
                                        strokeDasharray={`${(ringPercent / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                                        transform="rotate(-90 95 95)"
                                    />
                                )}

                                <text
                                    x="95"
                                    y="108"
                                    textAnchor="middle"
                                    fill="var(--sp-tx)"
                                    fontSize="40"
                                    fontWeight="700"
                                    style={{
                                        fontFamily: "var(--font-grotesk)",
                                    }}
                                >
                                    {percent}%
                                </text>
                            </svg>
                        )}

                        <div className="min-w-0 flex-1 basis-[140px] min-[480px]:basis-[180px]">
                            <div className={label}>Payable this month</div>

                            <div
                                className={`${display} mt-1 break-words tabular-nums text-[clamp(26px,8.5vw,38px)] font-bold leading-tight text-[var(--sp-y)] min-[900px]:text-[clamp(32px,3.4vw,48px)]`}
                            >
                                {formatAmount(selectedFinalSalary)}
                            </div>

                            {selectedOriginalSalary !== null && (
                                <div className="mt-1 text-sm text-[var(--sp-mu)]">
                                    {isMonthly
                                        ? `of ${formatAmount(selectedOriginalSalary)} monthly salary`
                                        : `at ${formatAmount(selectedOriginalSalary)} per day`}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Original salary */}
                <div className={moneyCard}>
                    <div className={label}>Original salary</div>
                    <div className={moneyNum}>
                        {selectedOriginalSalary !== null
                            ? formatAmount(selectedOriginalSalary)
                            : "—"}
                    </div>
                </div>

                {/* Difference */}
                {difference !== null && (
                    <div className={moneyCard}>
                        <div className={label}>Difference</div>
                        <div className={`${moneyNum} text-[var(--sp-r)]`}>
                            {formatAmount(Math.max(0, difference))}
                        </div>
                    </div>
                )}

                {/* Salary type */}
                <div
                    className={`${card} min-w-0 justify-between ${percent === null ? "col-span-2 min-[900px]:col-span-1" : ""}`}
                >
                    <div className={label}>Salary type</div>
                    <div className={typeNum}>
                        {isMonthly ? "Monthly" : "Daily"}
                    </div>
                </div>

                {/* Share paid */}
                {percent !== null && (
                    <div className={`${card} min-w-0 justify-between`}>
                        <div className={label}>Share paid</div>
                        <div>
                            <div className={`${typeNum} text-[var(--sp-y)]`}>
                                {percent}%
                            </div>

                            <div
                                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--sp-s2)]"
                                aria-hidden="true"
                            >
                                <div
                                    className="h-full rounded-full bg-[var(--sp-y)]"
                                    style={{ width: `${ringPercent}%` }}
                                />
                            </div>
                        </div>
                    </div>
                )}

                <StatCard tone="g" value={selectedCounts.present} dimZero>
                    Present
                </StatCard>

                <StatCard tone="r" value={selectedCounts.absent} dimZero>
                    Absent
                </StatCard>

                <div className={splitSlot}>
                    <SplitStatCard
                        title="Half day"
                        paid={selectedCounts.paidHalfDay}
                        unpaid={selectedCounts.unpaidHalfDay}
                    />
                </div>

                <div className={splitSlot}>
                    <SplitStatCard
                        title="Leave"
                        paid={selectedCounts.paidLeaveDays}
                        unpaid={selectedCounts.unpaidLeaveDays}
                    />
                </div>

                {/* Monthly Attendance Summary */}
                {isMonthly && (
                    <div
                        className={`${card} col-span-2 min-w-0 min-[900px]:col-span-4`}
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <div className={label}>
                                Monthly Attendance Summary
                            </div>

                            <div className="text-sm text-[var(--sp-mu)]">
                                {selectedMonthLabel} · As of{" "}
                                {formatSummaryDate(selectedSummaryAsOfDate)}
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
                            <div className={tile}>
                                <div className={label}>Paid Days</div>
                                <div className={`${bigNum} text-[var(--sp-g)]`}>
                                    {formatDayCount(
                                        selectedAttendanceSummary.paidDays,
                                    )}
                                </div>
                            </div>

                            <div className={tile}>
                                <div className={label}>Unpaid Days</div>
                                <div className={`${bigNum} text-[var(--sp-r)]`}>
                                    {formatDayCount(
                                        selectedAttendanceSummary.unpaidDays,
                                    )}
                                </div>
                            </div>

                            <div className={tile}>
                                <div className={label}>Total Working Days</div>
                                <div>
                                    <div className={bigNum}>
                                        {formatDayCount(
                                            selectedAttendanceSummary.totalWorkingDays,
                                        )}
                                    </div>
                                    <div className="text-xs text-[var(--sp-mu)]">
                                        Full month
                                    </div>
                                </div>
                            </div>

                            <div className={tile}>
                                <div className={label}>Joining Date</div>
                                <div className="break-words text-base font-semibold">
                                    {formatSummaryDate(selectedJoiningDate)}
                                </div>
                            </div>
                        </div>

                        <p className="mt-4 text-xs leading-relaxed text-[var(--sp-mu)]">
                            Paid and unpaid days are calculated only up to{" "}
                            {formatSummaryDate(selectedSummaryAsOfDate)}.
                            Future dates are not counted as absent.
                        </p>
                    </div>
                )}
            </div>
        </>
    );
}

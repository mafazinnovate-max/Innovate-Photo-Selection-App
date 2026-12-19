import {
    SplitStatCard,
    StatCard,
    bento,
    bigNum,
    card,
    display,
    label,
} from "./ui";

type Props = {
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

/* Paise are shown only when there are any, which keeps large amounts short. */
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

function formatDayCount(value: number) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/*
 * Layout (UI only):
 * - Phones and tablets: two columns. Money cards sit side by side, the
 *   Half day and Leave cards and the summary take the full width so every
 *   value stays readable.
 * - From 900px: the four-column bento from the approved design.
 */
const moneyCard = `${card} min-w-0 justify-between`;
const moneyNum = `${bigNum} break-words tabular-nums !text-[clamp(17px,5.4vw,22px)] min-[900px]:!text-[clamp(18px,2vw,28px)]`;
const typeNum = `${bigNum} break-words !text-[clamp(20px,6.4vw,28px)] min-[900px]:!text-[clamp(26px,2.6vw,38px)]`;

/* Wraps a card from ./ui so it is full width on phones and tablets. */
const splitSlot =
     "col-span-1 min-w-0 [&>*]:h-full [&>*]:w-full";

/* Inner tile used inside the Monthly Attendance Summary. */
const tile =
    "flex min-w-0 flex-col justify-between rounded-[10px] border border-white/5 bg-[var(--sp-s2)] px-3 py-2.5";

export default function StaffSalary({
    salaryType,
    originalSalary,
    finalSalary,
    counts,
    attendanceSummary,
    summaryAsOfDate,
    joiningDate,
    monthLabel,
}: Props) {
    const isMonthly = salaryType === "MONTHLY";
    const hasBase = isMonthly && originalSalary !== null && originalSalary > 0;

    const percent = hasBase
        ? Math.round((finalSalary / (originalSalary as number)) * 100)
        : null;
    const ringPercent = percent === null ? 0 : Math.min(100, Math.max(0, percent));
    const difference = hasBase ? (originalSalary as number) - finalSalary : null;

    return (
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
                                style={{ fontFamily: "var(--font-grotesk)" }}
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
                            {formatAmount(finalSalary)}
                        </div>
                        {originalSalary !== null && (
                            <div className="mt-1 text-sm text-[var(--sp-mu)]">
                                {isMonthly
                                    ? `of ${formatAmount(originalSalary)} monthly salary`
                                    : `at ${formatAmount(originalSalary)} per day`}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Original salary */}
            <div className={moneyCard}>
                <div className={label}>Original salary</div>
                <div className={moneyNum}>
                    {originalSalary !== null ? formatAmount(originalSalary) : "—"}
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
                <div className={typeNum}>{isMonthly ? "Monthly" : "Daily"}</div>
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

            <StatCard tone="g" value={counts.present} dimZero>
                Present
            </StatCard>

            <StatCard tone="r" value={counts.absent} dimZero>
                Absent
            </StatCard>

            <div className={splitSlot}>
                <SplitStatCard
                    title="Half day"
                    paid={counts.paidHalfDay}
                    unpaid={counts.unpaidHalfDay}
                />
            </div>

            <div className={splitSlot}>
                <SplitStatCard
                    title="Leave"
                    paid={counts.paidLeaveDays}
                    unpaid={counts.unpaidLeaveDays}
                />
            </div>

            {/* Monthly Attendance Summary */}
            {isMonthly && (
                <div
                    className={`${card} col-span-2 min-w-0 min-[900px]:col-span-4`}
                >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <div className={label}>Monthly Attendance Summary</div>

                        <div className="text-sm text-[var(--sp-mu)]">
                            {monthLabel} · As of {formatSummaryDate(summaryAsOfDate)}
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-3">
                        <div className={tile}>
                            <div className={label}>Paid Days</div>
                            <div className={`${bigNum} text-[var(--sp-g)]`}>
    {formatDayCount(attendanceSummary.paidDays)}
</div>
                        </div>

                        <div className={tile}>
                            <div className={label}>Unpaid Days</div>
                           <div className={`${bigNum} text-[var(--sp-r)]`}>
    {formatDayCount(attendanceSummary.unpaidDays)}
</div>
                        </div>

                        <div className={tile}>
                            <div className={label}>Total Working Days</div>
                            <div>
                                <div className={bigNum}>
                                    {formatDayCount(attendanceSummary.totalWorkingDays)}
                                </div>
                                <div className="text-xs text-[var(--sp-mu)]">
                                    Full month
                                </div>
                            </div>
                        </div>

                        <div className={tile}>
                            <div className={label}>Joining Date</div>
                            <div className="break-words text-base font-semibold">
                                {formatSummaryDate(joiningDate)}
                            </div>
                        </div>
                    </div>

                    <p className="mt-4 text-xs leading-relaxed text-[var(--sp-mu)]">
                        Paid and unpaid days are calculated only up to{" "}
                        {formatSummaryDate(summaryAsOfDate)}. Future dates are
                        not counted as absent.
                    </p>
                </div>
            )}
        </div>
    );
}

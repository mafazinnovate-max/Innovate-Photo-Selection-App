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

const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/* Full width on phones, one column from 900px. */
const moneyCard = `${card} col-span-2 min-w-0 min-[900px]:col-span-1`;
const moneyNum = `${bigNum} break-words tabular-nums min-[900px]:!text-[clamp(18px,2vw,28px)]`;

export default function StaffSalary({
    salaryType,
    originalSalary,
    finalSalary,
    counts,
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
            <div
                className={`${card} col-span-2 min-w-0 justify-center bg-gradient-to-br from-[var(--sp-s)] to-[#23211A] min-[900px]:row-span-2`}
            >
                <div className="flex flex-wrap items-center gap-4 min-[900px]:gap-7">
                    {percent !== null && (
                        <svg
                            viewBox="0 0 190 190"
                            role="img"
                            aria-label={`${percent} percent of original salary payable`}
                            className="h-[104px] w-[104px] shrink-0 min-[900px]:h-[170px] min-[900px]:w-[170px]"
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

                    <div className="min-w-0 flex-1 basis-[180px]">
                        <div className={label}>Payable this month</div>
                        <div
                            className={`${display} mt-1 break-words text-[clamp(26px,8.5vw,38px)] font-bold leading-tight text-[var(--sp-y)] min-[900px]:text-[clamp(32px,3.4vw,48px)]`}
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

            <div className={moneyCard}>
                <div className={label}>Original salary</div>
                <div className={moneyNum}>
                    {originalSalary !== null ? formatAmount(originalSalary) : "—"}
                </div>
            </div>

            {difference !== null && (
                <div className={moneyCard}>
                    <div className={label}>Difference</div>
                    <div className={`${moneyNum} text-[var(--sp-r)]`}>
                        {formatAmount(Math.max(0, difference))}
                    </div>
                </div>
            )}

            <div
                className={`${card} min-w-0 ${percent === null ? "col-span-2 min-[900px]:col-span-1" : ""}`}
            >
                <div className={label}>Salary type</div>
                <div className={bigNum}>{isMonthly ? "Monthly" : "Daily"}</div>
            </div>

            {percent !== null && (
                <div className={`${card} min-w-0`}>
                    <div className={label}>Share paid</div>
                    <div className={`${bigNum} text-[var(--sp-y)]`}>
                        {percent}%
                    </div>
                </div>
            )}

            <StatCard tone="g" value={counts.present} dimZero>
                Present
            </StatCard>

            <StatCard tone="r" value={counts.absent} dimZero>
                Absent
            </StatCard>

            <SplitStatCard
                title="Half day"
                paid={counts.paidHalfDay}
                unpaid={counts.unpaidHalfDay}
            />

            <SplitStatCard
                title="Leave"
                paid={counts.paidLeaveDays}
                unpaid={counts.unpaidLeaveDays}
            />
        </div>
    );
}
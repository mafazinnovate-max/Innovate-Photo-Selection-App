import { StatCard, bento, bigNum, card, display, label } from "./ui";

type Props = {
    salaryType: "MONTHLY" | "DAILY";
    originalSalary: number | null;
    finalSalary: number;
   counts: {
    present: number;
    absent: number;
    paidHalfDay: number;
    unpaidHalfDay: number;    paidLeaveDays: number;
    unpaidLeaveDays: number;
};
};

function formatAmount(amount: number) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(amount);
}

const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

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
                className={`${card} col-span-2 justify-center bg-gradient-to-br from-[var(--sp-s)] to-[#23211A] min-[900px]:row-span-2`}
            >
                <div className="my-auto flex flex-wrap items-center gap-7">
                    {percent !== null && (
                        <svg
                            width="170"
                            height="170"
                            viewBox="0 0 190 190"
                            role="img"
                            aria-label={`${percent} percent of original salary payable`}
                        >
                            <circle
                                cx="95"
                                cy="95"
                                r={RADIUS}
                                fill="none"
                                stroke="var(--sp-s2)"
                                strokeWidth="14"
                            />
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
                            <text
                                x="95"
                                y="102"
                                textAnchor="middle"
                                fill="var(--sp-tx)"
                                fontSize="34"
                                fontWeight="700"
                                style={{ fontFamily: "var(--font-grotesk)" }}
                            >
                                {percent}%
                            </text>
                        </svg>
                    )}

                    <div>
                        <div className={label}>Payable this month</div>
                        <div
                            className={`${display} mt-1.5 text-[38px] font-bold text-[var(--sp-y)] min-[900px]:text-5xl`}
                        >
                            {formatAmount(finalSalary)}
                        </div>
                        {originalSalary !== null && (
                            <div className="mt-1.5 text-sm text-[var(--sp-mu)]">
                                {isMonthly
                                    ? `of ${formatAmount(originalSalary)} monthly salary`
                                    : `at ${formatAmount(originalSalary)} per day`}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className={card}>
                <div className={label}>Salary type</div>
                <div className={bigNum}>{isMonthly ? "Monthly" : "Daily"}</div>
            </div>

            <div className={card}>
                <div className={label}>Original salary</div>
                <div className={`${bigNum} !text-2xl min-[900px]:!text-[28px]`}>
                    {originalSalary !== null ? formatAmount(originalSalary) : "—"}
                </div>
            </div>

            {difference !== null && percent !== null ? (
                <>
                    <div className={card}>
                        <div className={label}>Difference</div>
                        <div
                            className={`${bigNum} !text-2xl text-[var(--sp-r)] min-[900px]:!text-[28px]`}
                        >
                            {formatAmount(Math.max(0, difference))}
                        </div>
                    </div>

                    <div className={card}>
                        <div className={label}>Share paid</div>
                        <div className={`${bigNum} text-[var(--sp-y)]`}>
                            {percent}%
                        </div>
                    </div>
                </>
            ) : null}

            <StatCard tone="g" value={counts.present}>
    Present
</StatCard>

<StatCard tone="r" value={counts.absent}>
    Absent
</StatCard>

<StatCard tone="g" value={counts.paidHalfDay}>
    Paid Half Day
</StatCard>

<StatCard tone="r" value={counts.unpaidHalfDay}>
    Unpaid Half Day
</StatCard>

<StatCard tone="g" value={counts.paidLeaveDays}>
    Paid Leave
</StatCard>

<StatCard tone="r" value={counts.unpaidLeaveDays}>
    Unpaid Leave
</StatCard>
        </div>
    );
}
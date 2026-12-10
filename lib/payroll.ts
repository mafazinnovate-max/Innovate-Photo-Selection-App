
export type PayrollSalaryType = "MONTHLY" | "DAILY";

export type PayrollAttendance = {
    date: Date | string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY";
    checkIn: Date | string | null;
};

export type PayrollLeave = {
    leaveType: string;
    startDate: Date | string;
    endDate: Date | string;
    status: "APPROVED" | "PENDING" | "REJECTED";
};

export type PayrollInput = {
    salary: number | string | null;
    salaryType: PayrollSalaryType;
    joiningDate: Date | string;
    attendanceRecords: PayrollAttendance[];
    leaveRequests: PayrollLeave[];
    commonHolidays: unknown;
    month: string; // YYYY-MM
    today?: string; // YYYY-MM-DD; defaults to today's IST date
};

export type PayrollResult = {
    month: string;
    salaryType: PayrollSalaryType;
    basicSalary: number;
    paidLeave: number;
    unpaidLeave: number;
    workingDays: number;
    eligibleWorkingDays: number;
    deductions: number;
    finalSalary: number;
};

function toDateString(value: Date | string): string {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid payroll date");
    }

    return date.toISOString().slice(0, 10);
}

function getTodayIST(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function roundMoney(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseHolidays(value: unknown): {
    weekdays: Set<number>;
    dates: Set<string>;
} {
    const weekdays = new Set<number>();
    const dates = new Set<string>();

    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { weekdays, dates };
    }

    const holidays = value as {
        weekdays?: unknown;
        dates?: unknown;
    };

    if (Array.isArray(holidays.weekdays)) {
        for (const day of holidays.weekdays) {
            if (Number.isInteger(day) && day >= 0 && day <= 6) {
                weekdays.add(day);
            }
        }
    }

    if (Array.isArray(holidays.dates)) {
        for (const date of holidays.dates) {
            if (
                typeof date === "string" &&
                /^\d{4}-\d{2}-\d{2}$/.test(date)
            ) {
                dates.add(date);
            }
        }
    }

    return { weekdays, dates };
}

function getWeekday(dateString: string): number {
    return new Date(`${dateString}T00:00:00.000Z`).getUTCDay();
}

function getMonthDates(month: string): string[] {
    if (!/^\d{4}-\d{2}$/.test(month)) {
        throw new Error("Month must be in YYYY-MM format");
    }

    const [year, monthNumber] = month.split("-").map(Number);

    if (monthNumber < 1 || monthNumber > 12) {
        throw new Error("Invalid payroll month");
    }

    const daysInMonth = new Date(
        Date.UTC(year, monthNumber, 0),
    ).getUTCDate();

    return Array.from({ length: daysInMonth }, (_, index) => {
        return `${month}-${String(index + 1).padStart(2, "0")}`;
    });
}

function getLeaveType(leaveType: string): {
    type: string;
    isHalfDay: boolean;
} {
    const isHalfDay = leaveType.endsWith("_HALF");

    return {
        type: isHalfDay
            ? leaveType.slice(0, -5)
            : leaveType,
        isHalfDay,
    };
}

export function calculatePayroll(
    input: PayrollInput,
): PayrollResult {
    const dates = getMonthDates(input.month);
    const today = input.today ?? getTodayIST();

    const monthStart = dates[0];
    const monthEnd = dates[dates.length - 1];

    const joiningDate = toDateString(input.joiningDate);
    const salary = Math.max(0, Number(input.salary ?? 0));

    if (!Number.isFinite(salary)) {
        throw new Error("Invalid staff salary");
    }

    const holidays = parseHolidays(input.commonHolidays);

    const isHoliday = (date: string) => {
        return (
            holidays.dates.has(date) ||
            holidays.weekdays.has(getWeekday(date))
        );
    };

    const workingDates = dates.filter((date) => !isHoliday(date));

    const eligibleDates = workingDates.filter(
        (date) => date >= joiningDate,
    );

    const attendanceMap = new Map<string, PayrollAttendance>();

    for (const record of input.attendanceRecords) {
        const date = toDateString(record.date);

        if (date >= monthStart && date <= monthEnd) {
            attendanceMap.set(date, record);
        }
    }

    const approvedLeaveMap = new Map<
        string,
        { type: string; isHalfDay: boolean }
    >();

    for (const leave of input.leaveRequests) {
        if (leave.status !== "APPROVED") {
            continue;
        }

        const { type, isHalfDay } = getLeaveType(leave.leaveType);

        const start = toDateString(leave.startDate);
        const end = toDateString(leave.endDate);

        for (const date of dates) {
            if (date < start || date > end) {
                continue;
            }

            if (date >= joiningDate && !isHoliday(date)) {
                approvedLeaveMap.set(date, { type, isHalfDay });
            }
        }
    }

    const dailyRate =
        input.salaryType === "MONTHLY" && workingDates.length > 0
            ? salary / workingDates.length
            : salary;

    let paidLeave = 0;
    let unpaidLeave = 0;
    let deductions = 0;
    let dailySalaryEarned = 0;

    for (const date of dates) {
        if (date < joiningDate) {
            continue;
        }

        const attendance = attendanceMap.get(date);
        const leave = approvedLeaveMap.get(date);
        const holiday = isHoliday(date);

        if (input.salaryType === "MONTHLY") {
            // Configured holidays are already paid in monthly salary.
            if (holiday) {
                continue;
            }

            // Approved leave takes precedence over automatic absence.
            if (leave) {
                const leaveDays = leave.isHalfDay ? 0.5 : 1;

                if (leave.type === "EL") {
                    paidLeave += leaveDays;

                    // EL_HALF: if the remaining half was not worked,
                    // deduct that remaining half.
                    if (leave.isHalfDay && !attendance?.checkIn) {
                        unpaidLeave += 0.5;
                        deductions += dailyRate * 0.5;
                    }
                } else {
                    unpaidLeave += leaveDays;
                    deductions += dailyRate * leaveDays;

                    // Unpaid half-day leave: if the remaining half
                    // was also not worked, deduct that half too.
                    if (leave.isHalfDay && !attendance?.checkIn) {
                        unpaidLeave += 0.5;
                        deductions += dailyRate * 0.5;
                    }
                }

                continue;
            }

            // Preserve explicitly recorded attendance.
            if (attendance) {
                if (attendance.status === "ABSENT") {
                    unpaidLeave += 1;
                    deductions += dailyRate;
                } else if (attendance.status === "HALF_DAY") {
                    const deductionDays = attendance.checkIn ? 0.5 : 1;

                    unpaidLeave += deductionDays;
                    deductions += dailyRate * deductionDays;
                }

                continue;
            }

            // Automatically treat only completed working days as absent.
            if (date < today) {
                unpaidLeave += 1;
                deductions += dailyRate;
            }

            continue;
        }

        // DAILY salary: holidays are paid only when staff actually works.
        if (holiday) {
            if (attendance) {
                if (attendance.status === "PRESENT") {
                    dailySalaryEarned += salary;
                } else if (attendance.status === "HALF_DAY") {
                    dailySalaryEarned += salary * 0.5;
                }
            }

            continue;
        }

        if (leave) {
            const leaveDays = leave.isHalfDay ? 0.5 : 1;

            if (leave.type === "EL") {
                paidLeave += leaveDays;
                dailySalaryEarned += salary * leaveDays;

                // EL_HALF: the remaining half is also paid
                // when staff has checked in and worked.
                if (leave.isHalfDay) {
                    if (attendance?.checkIn) {
                        dailySalaryEarned += salary * 0.5;
                    } else {
                        unpaidLeave += 0.5;
                    }
                }
            } else {
                unpaidLeave += leaveDays;

                // Unpaid half-day leave: pay the worked half
                // only when an actual check-in exists.
                if (leave.isHalfDay) {
                    if (attendance?.checkIn) {
                        dailySalaryEarned += salary * 0.5;
                    } else {
                        unpaidLeave += 0.5;
                    }
                }
            }

            continue;
        }

        if (attendance) {
            if (attendance.status === "PRESENT") {
                dailySalaryEarned += salary;
            } else if (attendance.status === "HALF_DAY") {
                dailySalaryEarned += salary * 0.5;
            }
        }
    }

    const eligibleWorkingDays = eligibleDates.length;

    const monthlyBaseSalary =
        input.salaryType === "MONTHLY"
            ? dailyRate * eligibleWorkingDays
            : salary;

    const finalSalary =
        input.salaryType === "MONTHLY"
            ? Math.max(0, monthlyBaseSalary - deductions)
            : dailySalaryEarned;

    return {
        month: input.month,
        salaryType: input.salaryType,
        basicSalary: roundMoney(salary),
        paidLeave: roundMoney(paidLeave),
        unpaidLeave: roundMoney(unpaidLeave),
        workingDays: workingDates.length,
        eligibleWorkingDays,
        deductions: roundMoney(deductions),
        finalSalary: roundMoney(finalSalary),
    };
}


export type AttendanceSummary = {
    paidDays: number;
    unpaidDays: number;
    totalWorkingDays: number;
};

export function calculateAttendanceSummary(
    input: PayrollInput,
): AttendanceSummary {
    const dates = getMonthDates(input.month);
    const today = input.today ?? getTodayIST();

    const joiningDate = toDateString(input.joiningDate);
    const holidays = parseHolidays(input.commonHolidays);

    const isHoliday = (date: string) =>
        holidays.dates.has(date) ||
        holidays.weekdays.has(getWeekday(date));

    const attendanceMap = new Map<string, PayrollAttendance>();

    for (const record of input.attendanceRecords) {
        const date = toDateString(record.date);
        attendanceMap.set(date, record);
    }

    const leaveMap = new Map<
        string,
        { type: string; isHalfDay: boolean }
    >();

    for (const leave of input.leaveRequests) {
        if (leave.status !== "APPROVED") continue;

        const { type, isHalfDay } = getLeaveType(leave.leaveType);
        const start = toDateString(leave.startDate);
        const end = toDateString(leave.endDate);

        for (const date of dates) {
            if (date >= start && date <= end) {
                leaveMap.set(date, { type, isHalfDay });
            }
        }
    }

    const totalWorkingDays = dates.filter(
        (date) => !isHoliday(date),
    ).length;

    let paidDays = 0;
    let unpaidDays = 0;

    for (const date of dates) {
        if (date < joiningDate || isHoliday(date) || date > today) {
            continue;
        }

        const attendance = attendanceMap.get(date);
        const leave = leaveMap.get(date);

        if (leave) {
            if (leave.type === "EL") {
                if (leave.isHalfDay) {
                    paidDays += attendance?.checkIn ? 1 : 0.5;

                    if (!attendance?.checkIn) {
                        unpaidDays += 0.5;
                    }
                } else {
                    paidDays += 1;
                }
            } else {
                if (leave.isHalfDay) {
                    if (attendance?.checkIn) {
                        paidDays += 0.5;
                        unpaidDays += 0.5;
                    } else {
                        unpaidDays += 1;
                    }
                } else {
                    unpaidDays += 1;
                }
            }

            continue;
        }

        if (attendance) {
            if (attendance.status === "PRESENT") {
                paidDays += 1;
            } else if (attendance.status === "ABSENT") {
                unpaidDays += 1;
            } else if (attendance.status === "HALF_DAY") {
                if (attendance.checkIn) {
                    paidDays += 0.5;
                    unpaidDays += 0.5;
                } else {
                    unpaidDays += 1;
                }
            }

            continue;
        }

        // Automatically count only completed days as absent.
        if (date < today) {
            unpaidDays += 1;
        }
    }

    return {
        paidDays: roundMoney(paidDays),
        unpaidDays: roundMoney(unpaidDays),
        totalWorkingDays,
    };
}



"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

interface StaffTask {
    id: string;
    title: string;
    description: string | null;
    taskDate: string;
    staffCompleted: boolean;
    staffCompletedAt: string | null;
    adminVerified: boolean;
    adminVerifiedAt: string | null;
    createdAt: string;
}

interface WorkReport {
    id: string;
    date: string;
    workReport: string;
}

type Tab = "tasks" | "reports";
type TaskFilter = "all" | "pending" | "staff-completed" | "done";

function getTodayDate() {
    const today = new Date();

    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function getDateKey(value: string) {
    return value.slice(0, 10);
}

function formatDate(value: string) {
    const date = new Date(`${getDateKey(value)}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

export default function StaffTasks() {
    const [activeTab, setActiveTab] = useState<Tab>("tasks");

    const [tasks, setTasks] = useState<StaffTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

    const [taskDateFilter, setTaskDateFilter] = useState("");
    const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");

    const [reports, setReports] = useState<WorkReport[]>([]);
    const [reportsLoading, setReportsLoading] = useState(false);
    const [reportsLoaded, setReportsLoaded] = useState(false);
    const [reportDateFilter, setReportDateFilter] = useState("");

    async function loadTasks() {
        try {
            const response = await fetch("/api/staff/tasks");
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load tasks.");
            }

            setTasks(data.tasks || []);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to load tasks.",
            );
        } finally {
            setLoading(false);
        }
    }

    async function loadReports() {
        setReportsLoading(true);

        try {
            const response = await fetch("/api/staff/work-reports");
            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to load work reports.",
                );
            }

            setReports(data.reports || []);
            setReportsLoaded(true);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to load work reports.",
            );
        } finally {
            setReportsLoading(false);
        }
    }

    useEffect(() => {
        void loadTasks();
    }, []);

    useEffect(() => {
        if (activeTab === "reports" && !reportsLoaded && !reportsLoading) {
            void loadReports();
        }
    }, [activeTab, reportsLoaded, reportsLoading]);

    async function handleCompletion(taskId: string, completed: boolean) {
        setUpdatingTaskId(taskId);

        try {
            const response = await fetch("/api/staff/tasks", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    taskId,
                    staffCompleted: completed,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update task.");
            }

            setTasks((current) =>
                current.map((task) =>
                    task.id === taskId
                        ? {
                              ...task,
                              staffCompleted: data.task.staffCompleted,
                              staffCompletedAt: data.task.staffCompletedAt,
                              adminVerified: data.task.adminVerified,
                              adminVerifiedAt: data.task.adminVerifiedAt,
                          }
                        : task,
                ),
            );

            toast.success(
                completed
                    ? "Task marked as completed."
                    : "Task marked as incomplete.",
            );
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to update task.",
            );
        } finally {
            setUpdatingTaskId(null);
        }
    }

    const filteredTasks = useMemo(() => {
        return tasks.filter((task) => {
            const isDone = task.staffCompleted && task.adminVerified;

            if (
                taskDateFilter &&
                getDateKey(task.taskDate) !== taskDateFilter
            ) {
                return false;
            }

            if (taskFilter === "done" && !isDone) {
                return false;
            }

            if (taskFilter === "pending" && isDone) {
                return false;
            }

            if (
                taskFilter === "staff-completed" &&
                (!task.staffCompleted || task.adminVerified)
            ) {
                return false;
            }

            return true;
        });
    }, [tasks, taskDateFilter, taskFilter]);

    const filteredReports = useMemo(() => {
        return reports.filter((report) => {
            if (
                reportDateFilter &&
                getDateKey(report.date) !== reportDateFilter
            ) {
                return false;
            }

            return true;
        });
    }, [reports, reportDateFilter]);

    const pendingCount = tasks.filter(
        (task) => !(task.staffCompleted && task.adminVerified),
    ).length;

    const completedCount = tasks.length - pendingCount;

    return (
        <div className="w-full min-w-0 space-y-6">
            <div>
                <h2 className="text-xl font-semibold text-[var(--sp-tx)]">
                    My Tasks
                </h2>
                <p className="mt-1 text-sm text-[var(--sp-mu)]">
                    View your assigned tasks and update your completion status.
                </p>
            </div>

            {/* Tabs */}
            <div className="flex w-full flex-wrap gap-2 rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-1.5">
                <button
                    type="button"
                    onClick={() => setActiveTab("tasks")}
                    className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold transition sm:flex-none ${
                        activeTab === "tasks"
                            ? "bg-[var(--sp-y)] text-black"
                            : "text-[var(--sp-mu)] hover:bg-black/5"
                    }`}
                >
                    My Tasks
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("reports")}
                    className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold transition sm:flex-none ${
                        activeTab === "reports"
                            ? "bg-[var(--sp-y)] text-black"
                            : "text-[var(--sp-mu)] hover:bg-black/5"
                    }`}
                >
                    My Work Reports
                </button>
            </div>

            {activeTab === "tasks" && (
                <div className="space-y-5">
                    {!loading && tasks.length > 0 && (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4">
                                <p className="text-sm text-[var(--sp-mu)]">
                                    Total Tasks
                                </p>
                                <p className="mt-1 text-2xl font-bold text-[var(--sp-tx)]">
                                    {tasks.length}
                                </p>
                            </div>

                            <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4">
                                <p className="text-sm text-[var(--sp-mu)]">
                                    Done
                                </p>
                                <p className="mt-1 text-2xl font-bold text-green-500">
                                    {completedCount}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Task filters */}
                    {!loading && tasks.length > 0 && (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4">
                            <h3 className="mb-3 text-sm font-semibold text-[var(--sp-tx)]">
                                Search & Filter Tasks
                            </h3>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="min-w-0">
                                    <label className="mb-2 block text-xs font-medium text-[var(--sp-mu)]">
                                        Search by date
                                    </label>
                                    <input
                                        type="date"
                                        value={taskDateFilter}
                                        onChange={(event) =>
                                            setTaskDateFilter(
                                                event.target.value,
                                            )
                                        }
                                        className="w-full min-w-0 rounded-lg border border-[var(--sp-b)] bg-[var(--sp-bg)] px-3 py-2.5 text-sm text-[var(--sp-tx)] [color-scheme:dark] outline-none focus:border-[var(--sp-y)]"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <label className="mb-2 block text-xs font-medium text-[var(--sp-mu)]">
                                        Filter by status
                                    </label>
                                    <select
                                        value={taskFilter}
                                        onChange={(event) =>
                                            setTaskFilter(
                                                event.target.value as TaskFilter,
                                            )
                                        }
                                        className="w-full rounded-lg border border-[var(--sp-b)] bg-[var(--sp-bg)] px-3 py-2.5 text-sm text-[var(--sp-tx)] outline-none focus:border-[var(--sp-y)]"
                                    >
                                        <option value="all">All Tasks</option>
                                        <option value="pending">Pending</option>
                                        <option value="staff-completed">
                                            Staff Completed - Waiting for Admin
                                        </option>
                                        <option value="done">Done</option>
                                    </select>
                                </div>
                            </div>

                            {(taskDateFilter || taskFilter !== "all") && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTaskDateFilter("");
                                        setTaskFilter("all");
                                    }}
                                    className="mt-3 text-xs font-semibold text-[var(--sp-y)] transition hover:opacity-80"
                                >
                                    Clear filters
                                </button>
                            )}
                        </div>
                    )}

                    {loading ? (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-8 text-center text-sm text-[var(--sp-mu)]">
                            Loading your tasks...
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-10 text-center">
                            <h3 className="font-semibold text-[var(--sp-tx)]">
                                No tasks assigned
                            </h3>
                            <p className="mt-2 text-sm text-[var(--sp-mu)]">
                                Your admin-assigned tasks will appear here.
                            </p>
                        </div>
                    ) : filteredTasks.length === 0 ? (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-8 text-center">
                            <p className="font-semibold text-[var(--sp-tx)]">
                                No matching tasks
                            </p>
                            <p className="mt-2 text-sm text-[var(--sp-mu)]">
                                Try changing or clearing your filters.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredTasks.map((task) => {
                                const isDone =
                                    task.staffCompleted && task.adminVerified;

                                return (
                                    <article
                                        key={task.id}
                                        className="min-w-0 rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4 sm:p-5"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <h3 className="break-words font-semibold text-[var(--sp-tx)]">
                                                    {task.title}
                                                </h3>

                                                <p className="mt-1 text-xs text-[var(--sp-mu)]">
                                                    Assigned date:{" "}
                                                    {formatDate(task.taskDate)}
                                                </p>
                                            </div>

                                            <span
                                                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                                                    isDone
                                                        ? "bg-green-500/10 text-green-500"
                                                        : "bg-amber-500/10 text-amber-500"
                                                }`}
                                            >
                                                {isDone ? "DONE" : "PENDING"}
                                            </span>
                                        </div>

                                        {task.description && (
                                            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--sp-mu)]">
                                                {task.description}
                                            </p>
                                        )}

                                        <div className="mt-5 space-y-3 border-t border-[var(--sp-b)] pt-4">
                                            <label className="flex cursor-pointer items-center gap-3 text-sm text-[var(--sp-tx)]">
                                                <input
                                                    type="checkbox"
                                                    checked={task.staffCompleted}
                                                    disabled={
                                                        updatingTaskId === task.id
                                                    }
                                                    onChange={(event) =>
                                                        void handleCompletion(
                                                            task.id,
                                                            event.target.checked,
                                                        )
                                                    }
                                                    className="h-4 w-4 accent-[var(--sp-y)]"
                                                />
                                                <span>
                                                    Staff Completed
                                                    <span className="ml-2 text-xs text-[var(--sp-mu)]">
                                                        (You)
                                                    </span>
                                                </span>
                                            </label>

                                            <div className="flex items-center gap-3 text-sm text-[var(--sp-mu)]">
                                                <input
                                                    type="checkbox"
                                                    checked={task.adminVerified}
                                                    readOnly
                                                    tabIndex={-1}
                                                    className="h-4 w-4 accent-[var(--sp-y)]"
                                                />
                                                <span>
                                                    Admin Verified
                                                    <span className="ml-2 text-xs">
                                                        (Admin only)
                                                    </span>
                                                </span>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    {pendingCount > 0 && !loading && (
                        <p className="text-center text-xs text-[var(--sp-mu)]">
                            {pendingCount} task
                            {pendingCount === 1 ? "" : "s"} pending completion
                            and admin verification.
                        </p>
                    )}
                </div>
            )}

            {activeTab === "reports" && (
                <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4">
                        <label className="mb-2 block text-sm font-medium text-[var(--sp-tx)]">
                            Search Work Reports by Date
                        </label>

                        <input
                            type="date"
                            value={reportDateFilter}
                            onChange={(event) =>
                                setReportDateFilter(event.target.value)
                            }
                            className="w-full rounded-lg border border-[var(--sp-b)] bg-[var(--sp-bg)] px-3 py-2.5 text-sm text-[var(--sp-tx)] [color-scheme:dark] outline-none focus:border-[var(--sp-y)]"
                        />

                        {reportDateFilter && (
                            <button
                                type="button"
                                onClick={() => setReportDateFilter("")}
                                className="mt-3 text-xs font-semibold text-[var(--sp-y)] transition hover:opacity-80"
                            >
                                Clear date filter
                            </button>
                        )}
                    </div>

                    {reportsLoading ? (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-8 text-center text-sm text-[var(--sp-mu)]">
                            Loading your work reports...
                        </div>
                    ) : filteredReports.length === 0 ? (
                        <div className="rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-10 text-center">
                            <h3 className="font-semibold text-[var(--sp-tx)]">
                                No work reports found
                            </h3>
                            <p className="mt-2 text-sm text-[var(--sp-mu)]">
                                {reportDateFilter
                                    ? "No work report was submitted on this date."
                                    : "Your submitted work reports will appear here."}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredReports.map((report) => (
                                <article
                                    key={report.id}
                                    className="min-w-0 rounded-xl border border-[var(--sp-b)] bg-[var(--sp-s)] p-4 sm:p-5"
                                >
                                    <p className="text-sm font-semibold text-[var(--sp-tx)]">
                                        {formatDate(report.date)}
                                    </p>

                                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--sp-mu)]">
                                        {report.workReport}
                                    </p>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

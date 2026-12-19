
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "react-toastify";

interface Staff {
    id: string;
    employeeId: string | null;
    fullName: string;
    designation: string | null;
    isActive?: boolean;
}

interface StaffTask {
    id: string;
    staffId: string;
    title: string;
    description: string | null;
    taskDate: string;
    staffCompleted: boolean;
    staffCompletedAt: string | null;
    adminVerified: boolean;
    adminVerifiedAt: string | null;
    createdAt: string;
    updatedAt: string;
    staff: {
        employeeId: string | null;
        fullName: string;
        designation: string | null;
    };
}

interface WorkReport {
    id: string;
    date: string;
    workReport: string | null;
    checkIn: string | null;
    checkOut: string | null;
}

type Tab = "tasks" | "reports";
type TaskFilter = "all" | "staffCompleted" | "fullyCompleted";

const STAFF_PAGE_SIZE = 8;
const ITEM_PAGE_SIZE = 10;

function getTodayDate() {
    const today = new Date();

    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function getDateKey(value: string) {
    return value.slice(0, 10);
}

function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function formatTime(value: string | null) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getPageNumbers(totalPages: number, currentPage: number) {
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);

    return Array.from(
        { length: Math.max(0, end - start + 1) },
        (_, index) => start + index,
    );
}

function Pagination({
    currentPage,
    totalPages,
    onPageChange,
}: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}) {
    if (totalPages <= 1) return null;

    return (
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-zinc-800 px-4 py-4">
            <button
                type="button"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
                Previous
            </button>

            {getPageNumbers(totalPages, currentPage).map((page) => (
                <button
                    key={page}
                    type="button"
                    onClick={() => onPageChange(page)}
                    className={`h-9 min-w-9 rounded-lg px-3 text-xs font-semibold transition ${
                        page === currentPage
                            ? "bg-violet-600 text-white"
                            : "border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                    }`}
                >
                    {page}
                </button>
            ))}

            <button
                type="button"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
                Next
            </button>
        </div>
    );
}

function StaffDirectory({
    staff,
    search,
    onSearchChange,
    selectedStaffId,
    onSelect,
    page,
    onPageChange,
    loading,
    emptyMessage,
}: {
    staff: Staff[];
    search: string;
    onSearchChange: (value: string) => void;
    selectedStaffId: string;
    onSelect: (member: Staff) => void;
    page: number;
    onPageChange: (page: number) => void;
    loading: boolean;
    emptyMessage: string;
}) {
    const filteredStaff = useMemo(() => {
        const query = search.trim().toLowerCase();

        return staff
            .filter((member) => {
                if (!query) return true;

                return (
                    member.fullName.toLowerCase().includes(query) ||
                    (member.employeeId || "").toLowerCase().includes(query)
                );
            })
            .sort((a, b) => {
                if (!a.employeeId) return 1;
                if (!b.employeeId) return -1;

                return a.employeeId.localeCompare(b.employeeId, undefined, {
                    numeric: true,
                    sensitivity: "base",
                });
            });
    }, [staff, search]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE),
    );

    const currentPage = Math.min(page, totalPages);

    const visibleStaff = filteredStaff.slice(
        (currentPage - 1) * STAFF_PAGE_SIZE,
        currentPage * STAFF_PAGE_SIZE,
    );

    return (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="font-semibold text-white">
                            Select Staff Member
                        </h3>
                        <p className="mt-1 text-xs text-zinc-500">
                            {filteredStaff.length} staff member
                            {filteredStaff.length === 1 ? "" : "s"} found
                        </p>
                    </div>

                    <div className="w-full sm:max-w-xs">
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                onSearchChange(event.target.value);
                                onPageChange(1);
                            }}
                            placeholder="Search name or employee ID..."
                            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-violet-500"
                        />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="p-10 text-center text-sm text-zinc-400">
                    Loading staff...
                </div>
            ) : visibleStaff.length === 0 ? (
                <div className="p-10 text-center">
                    <p className="font-medium text-zinc-300">
                        {emptyMessage}
                    </p>
                    <p className="mt-1 text-sm text-zinc-500">
                        Try another search.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                    {visibleStaff.map((member) => (
                        <button
                            key={member.id}
                            type="button"
                            onClick={() => onSelect(member)}
                            className={`min-w-0 rounded-xl border p-4 text-left transition ${
                                member.isActive === false
                                    ? "border-amber-500/50 bg-amber-500/10 hover:border-amber-400"
                                    : selectedStaffId === member.id
                                      ? "border-violet-500 bg-violet-500/10"
                                      : "border-zinc-800 bg-zinc-950 hover:border-zinc-600 hover:bg-zinc-800/70"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-sm font-bold text-violet-300">
                                    {member.fullName
                                        .trim()
                                        .charAt(0)
                                        .toUpperCase()}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-white">
                                        {member.fullName}
                                    </p>
                                    <p className="mt-1 truncate text-xs text-zinc-500">
                                        {member.employeeId || "No employee ID"}
                                    </p>
                                </div>

                                {member.isActive === false && (
                                    <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                                        Inactive
                                    </span>
                                )}
                            </div>

                            {member.designation && (
                                <p className="mt-3 truncate text-xs text-zinc-500">
                                    {member.designation}
                                </p>
                            )}
                        </button>
                    ))}
                </div>
            )}

            {!loading && filteredStaff.length > 0 && (
                <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={onPageChange}
                />
            )}
        </div>
    );
}

export default function AdminStaffTasks() {
    const [activeTab, setActiveTab] = useState<Tab>("tasks");

    const [staff, setStaff] = useState<Staff[]>([]);
    const [tasks, setTasks] = useState<StaffTask[]>([]);

    const [reportStaff, setReportStaff] = useState<Staff[]>([]);
    const [reports, setReports] = useState<WorkReport[]>([]);

    const [loading, setLoading] = useState(true);
    const [reportStaffLoading, setReportStaffLoading] = useState(false);
    const [reportsLoading, setReportsLoading] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

    const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
    const [deletingTasks, setDeletingTasks] = useState(false);

    const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);
    const [deletingReports, setDeletingReports] = useState(false);

    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        type: "tasks" | "reports";
        count: number;
        staffName: string;
    } | null>(null);

    const [staffId, setStaffId] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [taskDate, setTaskDate] = useState(getTodayDate());

    const [selectedTaskStaff, setSelectedTaskStaff] = useState<Staff | null>(
        null,
    );
    const [selectedReportStaff, setSelectedReportStaff] =
        useState<Staff | null>(null);

    const [taskSearch, setTaskSearch] = useState("");
    const [reportSearch, setReportSearch] = useState("");

    const [taskStaffPage, setTaskStaffPage] = useState(1);
    const [reportStaffPage, setReportStaffPage] = useState(1);

    const [taskPage, setTaskPage] = useState(1);
    const [reportPage, setReportPage] = useState(1);

    const [taskDateFilter, setTaskDateFilter] = useState("");
    const [reportDateFilter, setReportDateFilter] = useState("");

    const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");

    async function loadTasks() {
        try {
            const response = await fetch("/api/admin/staff-tasks");
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load tasks.");
            }

            setStaff(data.staff || []);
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

    async function loadReportStaff() {
        setReportStaffLoading(true);

        try {
            const response = await fetch("/api/admin/staff-work-reports");
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load staff.");
            }

            setReportStaff(data.staff || []);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to load staff.",
            );
        } finally {
            setReportStaffLoading(false);
        }
    }

    useEffect(() => {
        void loadTasks();
    }, []);

    useEffect(() => {
        if (activeTab === "reports" && reportStaff.length === 0) {
            void loadReportStaff();
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab !== "reports" || !selectedReportStaff) return;

        let cancelled = false;

        async function loadReports() {
            setReportsLoading(true);

            try {
                const params = new URLSearchParams({
                    staffId: selectedReportStaff!.id,
                });

                if (reportDateFilter) {
                    params.set("date", reportDateFilter);
                }

                const response = await fetch(
                    `/api/admin/staff-work-reports?${params.toString()}`,
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Unable to load work reports.",
                    );
                }

                if (!cancelled) {
                    setReports(data.reports || []);
                    setSelectedReportIds([]);
                    setReportPage(1);
                }
            } catch (error) {
                if (!cancelled) {
                    toast.error(
                        error instanceof Error
                            ? error.message
                            : "Unable to load work reports.",
                    );
                    setReports([]);
                    setSelectedReportIds([]);
                }
            } finally {
                if (!cancelled) {
                    setReportsLoading(false);
                }
            }
        }

        void loadReports();

        return () => {
            cancelled = true;
        };
    }, [activeTab, selectedReportStaff, reportDateFilter]);

    const selectedTasks = useMemo(() => {
        if (!selectedTaskStaff) return [];

        return tasks
            .filter((task) => {
                if (task.staffId !== selectedTaskStaff.id) return false;

                if (
                    taskDateFilter &&
                    getDateKey(task.taskDate) !== taskDateFilter
                ) {
                    return false;
                }

                if (
                    taskFilter === "staffCompleted" &&
                    !task.staffCompleted
                ) {
                    return false;
                }

                if (
                    taskFilter === "fullyCompleted" &&
                    !(task.staffCompleted && task.adminVerified)
                ) {
                    return false;
                }

                return true;
            })
            .sort(
                (a, b) =>
                    new Date(b.taskDate).getTime() -
                    new Date(a.taskDate).getTime(),
            );
    }, [tasks, selectedTaskStaff, taskDateFilter, taskFilter]);

    const totalTaskPages = Math.max(
        1,
        Math.ceil(selectedTasks.length / ITEM_PAGE_SIZE),
    );

    const visibleTasks = selectedTasks.slice(
        (taskPage - 1) * ITEM_PAGE_SIZE,
        taskPage * ITEM_PAGE_SIZE,
    );

    const totalReportPages = Math.max(
        1,
        Math.ceil(reports.length / ITEM_PAGE_SIZE),
    );

    const visibleReports = reports.slice(
        (reportPage - 1) * ITEM_PAGE_SIZE,
        reportPage * ITEM_PAGE_SIZE,
    );

    async function handleAssignTask(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

            if (
                !staffId ||
                !title.trim() ||
                !description.trim() ||
                !taskDate
            ) {
                toast.error("Please fill in all required fields, including description.");
                return;
            }

        setSubmitting(true);

        try {
            const response = await fetch("/api/admin/staff-tasks", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    staffId,
                    title: title.trim(),
                    description: description.trim(),
                    taskDate,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to assign task.");
            }

            toast.success("Task assigned successfully.");

            setTitle("");
            setDescription("");
            setTaskDate(getTodayDate());

            await loadTasks();
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to assign task.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    async function handleVerification(
        taskId: string,
        adminVerified: boolean,
    ) {
        setUpdatingTaskId(taskId);

        try {
            const response = await fetch("/api/admin/staff-tasks", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    taskId,
                    adminVerified,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to update verification.",
                );
            }

            setTasks((current) =>
                current.map((task) =>
                    task.id === taskId
                        ? {
                              ...task,
                              adminVerified: data.task.adminVerified,
                              adminVerifiedAt: data.task.adminVerifiedAt,
                          }
                        : task,
                ),
            );

            toast.success(
                adminVerified
                    ? "Task verified successfully."
                    : "Verification removed.",
            );
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to update verification.",
            );
        } finally {
            setUpdatingTaskId(null);
        }
    }

    function toggleTaskSelection(taskId: string) {
        setSelectedTaskIds((current) =>
            current.includes(taskId)
                ? current.filter((id) => id !== taskId)
                : [...current, taskId],
        );
    }

    function toggleAllTaskSelection() {
        if (selectedTasks.length === 0) return;

        const matchingIds = selectedTasks.map((task) => task.id);
        const allSelected = matchingIds.every((id) =>
            selectedTaskIds.includes(id),
        );

        setSelectedTaskIds((current) =>
            allSelected
                ? current.filter((id) => !matchingIds.includes(id))
                : Array.from(new Set([...current, ...matchingIds])),
        );
    }

    function toggleReportSelection(reportId: string) {
        setSelectedReportIds((current) =>
            current.includes(reportId)
                ? current.filter((id) => id !== reportId)
                : [...current, reportId],
        );
    }

    function toggleAllReportSelection() {
        if (reports.length === 0) return;

        const matchingIds = reports.map((report) => report.id);
        const allSelected = matchingIds.every((id) =>
            selectedReportIds.includes(id),
        );

        setSelectedReportIds((current) =>
            allSelected
                ? current.filter((id) => !matchingIds.includes(id))
                : Array.from(new Set([...current, ...matchingIds])),
        );
    }

    function handleBulkDeleteTasks() {
        if (
            !selectedTaskStaff ||
            selectedTaskIds.length === 0 ||
            deletingTasks
        ) {
            return;
        }

        const idsToDelete = selectedTaskIds.filter((id) =>
            selectedTasks.some((task) => task.id === id),
        );

        if (idsToDelete.length === 0) {
            setSelectedTaskIds([]);
            return;
        }

        setDeleteConfirmation({
            type: "tasks",
            count: idsToDelete.length,
            staffName: selectedTaskStaff.fullName,
        });
    }

    function handleBulkDeleteReports() {
        if (
            !selectedReportStaff ||
            selectedReportIds.length === 0 ||
            deletingReports
        ) {
            return;
        }

        const idsToDelete = selectedReportIds.filter((id) =>
            reports.some((report) => report.id === id),
        );

        if (idsToDelete.length === 0) {
            setSelectedReportIds([]);
            return;
        }

        setDeleteConfirmation({
            type: "reports",
            count: idsToDelete.length,
            staffName: selectedReportStaff.fullName,
        });
    }

    async function confirmBulkDelete() {
        if (!deleteConfirmation) return;

        const confirmation = deleteConfirmation;

        if (confirmation.type === "tasks") {
            if (!selectedTaskStaff || deletingTasks) return;

            const idsToDelete = selectedTaskIds.filter((id) =>
                selectedTasks.some((task) => task.id === id),
            );

            if (idsToDelete.length === 0) {
                setDeleteConfirmation(null);
                setSelectedTaskIds([]);
                return;
            }

            setDeletingTasks(true);

            try {
                const response = await fetch("/api/admin/staff-tasks", {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        staffId: selectedTaskStaff.id,
                        taskIds: idsToDelete,
                    }),
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Unable to delete selected tasks.",
                    );
                }

                setTasks((current) =>
                    current.filter((task) => !idsToDelete.includes(task.id)),
                );
                setSelectedTaskIds([]);
                setTaskPage(1);
                setDeleteConfirmation(null);

                toast.success(
                    `${data.deletedCount} task(s) permanently deleted.`,
                );
            } catch (error) {
                toast.error(
                    error instanceof Error
                        ? error.message
                        : "Unable to delete selected tasks.",
                );
            } finally {
                setDeletingTasks(false);
            }

            return;
        }

        if (!selectedReportStaff || deletingReports) return;

        const idsToDelete = selectedReportIds.filter((id) =>
            reports.some((report) => report.id === id),
        );

        if (idsToDelete.length === 0) {
            setDeleteConfirmation(null);
            setSelectedReportIds([]);
            return;
        }

        setDeletingReports(true);

        try {
            const response = await fetch("/api/admin/staff-work-reports", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    staffId: selectedReportStaff.id,
                    reportIds: idsToDelete,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to delete selected reports.",
                );
            }

            setReports((current) =>
                current.filter((report) => !idsToDelete.includes(report.id)),
            );
            setSelectedReportIds([]);
            setReportPage(1);
            setDeleteConfirmation(null);

            toast.success(
                `${data.deletedCount} work report(s) permanently deleted.`,
            );
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Unable to delete selected reports.",
            );
        } finally {
            setDeletingReports(false);
        }
    }

    function openTaskStaff(member: Staff) {
        setSelectedTaskIds([]);
        setSelectedTaskStaff(member);
        setTaskDateFilter("");
        setTaskFilter("all");
        setTaskPage(1);
    }

    function openReportStaff(member: Staff) {
        setSelectedReportIds([]);
        setSelectedReportStaff(member);
        setReportDateFilter("");
        setReportPage(1);
        setReports([]);
    }

    const taskFilterOptions: {
        value: TaskFilter;
        label: string;
        count: number;
    }[] = selectedTaskStaff
        ? [
              {
                  value: "all",
                  label: "All Tasks",
                  count: tasks.filter(
                      (task) => task.staffId === selectedTaskStaff.id,
                  ).length,
              },
              {
                  value: "staffCompleted",
                  label: "Staff Completed",
                  count: tasks.filter(
                      (task) =>
                          task.staffId === selectedTaskStaff.id &&
                          task.staffCompleted,
                  ).length,
              },
              {
                  value: "fullyCompleted",
                  label: "Fully Completed",
                  count: tasks.filter(
                      (task) =>
                          task.staffId === selectedTaskStaff.id &&
                          task.staffCompleted &&
                          task.adminVerified,
                  ).length,
              },
          ]
        : [];

    const allTasksSelected =
        selectedTasks.length > 0 &&
        selectedTasks.every((task) => selectedTaskIds.includes(task.id));

    const allReportsSelected =
        reports.length > 0 &&
        reports.every((report) => selectedReportIds.includes(report.id));

    const isDeleting =
        deletingTasks || deletingReports;

    return (
        <div className="w-full min-w-0 space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">
                    Staff Tasks & Reports
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                    Manage assigned tasks and review staff work reports.
                </p>
            </div>

            <div className="flex flex-wrap gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5">
                <button
                    type="button"
                    onClick={() => setActiveTab("tasks")}
                    className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold transition sm:flex-none ${
                        activeTab === "tasks"
                            ? "bg-violet-600 text-white shadow-lg shadow-violet-950/30"
                            : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                >
                    Staff Tasks
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("reports")}
                    className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold transition sm:flex-none ${
                        activeTab === "reports"
                            ? "bg-violet-600 text-white shadow-lg shadow-violet-950/30"
                            : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                >
                    Work Reports
                </button>
            </div>

            {activeTab === "tasks" && (
                <div className="space-y-6">
                    <form
                        onSubmit={handleAssignTask}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-sm sm:p-6"
                    >
                        <div className="mb-5">
                            <h3 className="text-base font-semibold text-white">
                                Assign New Task
                            </h3>
                            <p className="mt-1 text-sm text-zinc-500">
                                Create and assign a task to a staff member.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-zinc-300">
                                    Select Staff *
                                </label>
                                <select
                                    value={staffId}
                                    onChange={(event) =>
                                        setStaffId(event.target.value)
                                    }
                                    required
                                    disabled={loading || submitting}
                                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-violet-500 disabled:opacity-50"
                                >
                                    <option value="">
                                        Choose staff member
                                    </option>
                                    {staff.map((member) => (
                                        <option
                                            key={member.id}
                                            value={member.id}
                                        >
                                            {member.fullName}
                                            {member.employeeId
                                                ? ` (${member.employeeId})`
                                                : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-zinc-300">
                                    Task Date *
                                </label>
                                <input
                                    type="date"
                                    value={taskDate}
                                    onChange={(event) =>
                                        setTaskDate(event.target.value)
                                    }
                                    required
                                    disabled={submitting}
                                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white [color-scheme:dark] outline-none focus:border-violet-500"
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-medium text-zinc-300">
                                    Task Title *
                                </label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(event) =>
                                        setTitle(event.target.value)
                                    }
                                    placeholder="Enter task title"
                                    maxLength={200}
                                    required
                                    disabled={submitting}
                                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-medium text-zinc-300">
                                     Description *
                                </label>
                                    <textarea
                                        value={description}
                                        onChange={(event) => setDescription(event.target.value)}
                                        placeholder="Add task details..."
                                        rows={3}
                                        maxLength={5000}
                                        required
                                        disabled={submitting}
                                        className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                                    />
                            </div>
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="submit"
                                disabled={
                                    submitting ||
                                    loading ||
                                    staff.length === 0
                                }
                                className="w-full rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                            >
                                {submitting ? "Assigning..." : "Assign Task"}
                            </button>
                        </div>
                    </form>

                    {!selectedTaskStaff ? (
                        <StaffDirectory
                            staff={staff}
                            search={taskSearch}
                            onSearchChange={setTaskSearch}
                            selectedStaffId=""
                            onSelect={openTaskStaff}
                            page={taskStaffPage}
                            onPageChange={setTaskStaffPage}
                            loading={loading}
                            emptyMessage="No staff members found."
                        />
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
                            <div className="border-b border-zinc-800 p-4 sm:p-5">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedTaskStaff(null);
                                                setSelectedTaskIds([]);
                                            }}
                                            className="mb-3 text-xs font-semibold text-violet-400 transition hover:text-violet-300"
                                        >
                                            ← Back to staff
                                        </button>

                                        <h3 className="truncate text-lg font-bold text-white">
                                            {selectedTaskStaff.fullName}
                                        </h3>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            {selectedTaskStaff.employeeId ||
                                                "No employee ID"}
                                            {selectedTaskStaff.designation
                                                ? ` · ${selectedTaskStaff.designation}`
                                                : ""}
                                        </p>
                                    </div>

                                    <div className="w-full lg:max-w-xs">
                                        <label className="mb-2 block text-xs font-medium text-zinc-400">
                                            Find tasks by date
                                        </label>
                                        <input
                                            type="date"
                                            value={taskDateFilter}
                                            onChange={(event) => {
                                                setTaskDateFilter(
                                                    event.target.value,
                                                );
                                                setSelectedTaskIds([]);
                                                setTaskPage(1);
                                            }}
                                            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white [color-scheme:dark] outline-none focus:border-violet-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="border-b border-zinc-800 px-4 py-4 sm:px-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-zinc-200">
                                        Filter Tasks
                                    </p>
                                    <span className="text-xs text-zinc-500">
                                        {selectedTasks.length} matching task
                                        {selectedTasks.length === 1 ? "" : "s"}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    {taskFilterOptions.map((option) => (
                                        <button
                                            key={option.value}
                                            type="button"
                                            onClick={() => {
                                                setTaskFilter(option.value);
                                                setSelectedTaskIds([]);
                                                setTaskPage(1);
                                            }}
                                            className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left text-xs font-semibold transition ${
                                                taskFilter === option.value
                                                    ? "border-violet-500 bg-violet-500/15 text-violet-300"
                                                    : "border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
                                            }`}
                                        >
                                            <span>{option.label}</span>
                                            <span className="shrink-0 rounded-full bg-black/20 px-2 py-1 text-[10px] tabular-nums">
                                                {option.count}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {!loading && selectedTasks.length > 0 && (
                                <div className="border-b border-zinc-800 p-4 sm:px-5">
                                    <div className="flex flex-col gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 sm:flex-row sm:items-center sm:justify-between">
                                        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                                            <input
                                                type="checkbox"
                                                checked={allTasksSelected}
                                                onChange={toggleAllTaskSelection}
                                                disabled={deletingTasks}
                                                className="h-4 w-4 rounded border-zinc-600 accent-violet-500"
                                            />
                                            Select all {selectedTasks.length} matching tasks
                                        </label>

                                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                                            <span className="text-sm text-zinc-400">
                                                {selectedTaskIds.filter((id) =>
                                                    selectedTasks.some(
                                                        (task) => task.id === id,
                                                    ),
                                                ).length}{" "}
                                                selected
                                            </span>

                                            <button
                                                type="button"
                                                onClick={handleBulkDeleteTasks}
                                                disabled={
                                                    selectedTaskIds.length === 0 ||
                                                    deletingTasks
                                                }
                                                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {deletingTasks
                                                    ? "Deleting..."
                                                    : "Delete Selected"}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {loading ? (
                                <div className="p-10 text-center text-sm text-zinc-400">
                                    Loading tasks...
                                </div>
                            ) : visibleTasks.length === 0 ? (
                                <div className="p-10 text-center">
                                    <p className="font-medium text-zinc-300">
                                        No tasks found
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-500">
                                        {taskFilter !== "all"
                                            ? "No tasks match the selected completion filter."
                                            : taskDateFilter
                                              ? "No tasks assigned on this date."
                                              : "No tasks have been assigned to this staff member yet."}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4 bg-zinc-950/40 p-3 sm:p-5">
                                    {visibleTasks.map((task) => {
                                        const isDone =
                                            task.staffCompleted &&
                                            task.adminVerified;

                                        return (
                                            <article
                                                key={task.id}
                                                className="min-w-0 rounded-2xl border border-zinc-700/80 bg-zinc-900 p-4 shadow-sm transition hover:border-zinc-600 sm:p-5"
                                            >
                                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                    <div className="flex min-w-0 flex-1 items-start gap-3">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedTaskIds.includes(
                                                                task.id,
                                                            )}
                                                            onChange={() =>
                                                                toggleTaskSelection(
                                                                    task.id,
                                                                )
                                                            }
                                                            disabled={deletingTasks}
                                                            aria-label={`Select task ${task.title}`}
                                                            className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-600 accent-violet-500"
                                                        />

                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <h4 className="break-words font-semibold text-white">
                                                                    {task.title}
                                                                </h4>

                                                                <span
                                                                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                                                                        isDone
                                                                            ? "bg-emerald-500/15 text-emerald-400"
                                                                            : "bg-amber-500/15 text-amber-400"
                                                                    }`}
                                                                >
                                                                    {isDone
                                                                        ? "DONE"
                                                                        : "PENDING"}
                                                                </span>
                                                            </div>

                                                            <p className="mt-2 text-xs text-zinc-500">
                                                                {formatDate(
                                                                    task.taskDate,
                                                                )}
                                                            </p>

                                                            {task.description && (
                                                                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-300">
                                                                    {task.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-zinc-700/70 bg-zinc-950 p-3 sm:grid-cols-2 sm:p-4">
                                                    <label className="flex min-w-0 items-center gap-2 text-sm text-zinc-300">
                                                        <input
                                                            type="checkbox"
                                                            checked={
                                                                task.staffCompleted
                                                            }
                                                            readOnly
                                                            className="h-4 w-4 shrink-0 rounded border-zinc-600 accent-emerald-500"
                                                        />
                                                        <span>
                                                            Staff Completed
                                                            <span className="ml-1 text-xs text-zinc-500">
                                                                (Staff only)
                                                            </span>
                                                        </span>
                                                    </label>

                                                    <label
                                                        className={`flex min-w-0 items-center gap-2 text-sm ${
                                                            !task.staffCompleted
                                                                ? "text-zinc-600"
                                                                : "text-zinc-300"
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={
                                                                task.adminVerified
                                                            }
                                                            disabled={
                                                                !task.staffCompleted ||
                                                                updatingTaskId ===
                                                                    task.id
                                                            }
                                                            onChange={(event) =>
                                                                void handleVerification(
                                                                    task.id,
                                                                    event.target
                                                                        .checked,
                                                                )
                                                            }
                                                            className="h-4 w-4 shrink-0 rounded border-zinc-600 accent-violet-500"
                                                        />
                                                        <span>
                                                            Admin Verified
                                                            <span className="ml-1 text-xs text-zinc-500">
                                                                (Admin only)
                                                            </span>
                                                        </span>
                                                        {updatingTaskId ===
                                                            task.id && (
                                                            <span className="text-xs text-violet-400">
                                                                Updating...
                                                            </span>
                                                        )}
                                                    </label>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            )}

                            <Pagination
                                currentPage={Math.min(
                                    taskPage,
                                    totalTaskPages,
                                )}
                                totalPages={totalTaskPages}
                                onPageChange={setTaskPage}
                            />
                        </div>
                    )}
                </div>
            )}

            {activeTab === "reports" && (
                <div className="space-y-5">
                    {!selectedReportStaff ? (
                        <StaffDirectory
                            staff={reportStaff}
                            search={reportSearch}
                            onSearchChange={setReportSearch}
                            selectedStaffId=""
                            onSelect={openReportStaff}
                            page={reportStaffPage}
                            onPageChange={setReportStaffPage}
                            loading={reportStaffLoading}
                            emptyMessage="No staff members found."
                        />
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
                            <div className="border-b border-zinc-800 p-4 sm:p-5">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedReportStaff(null);
                                                setReports([]);
                                                setSelectedReportIds([]);
                                                setReportDateFilter("");
                                                setReportPage(1);
                                            }}
                                            className="mb-3 text-xs font-semibold text-violet-400 transition hover:text-violet-300"
                                        >
                                            ← Back to staff
                                        </button>

                                        <h3 className="truncate text-lg font-bold text-white">
                                            {selectedReportStaff.fullName}
                                        </h3>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            {selectedReportStaff.employeeId ||
                                                "No employee ID"}
                                            {selectedReportStaff.designation
                                                ? ` · ${selectedReportStaff.designation}`
                                                : ""}
                                            {selectedReportStaff.isActive ===
                                                false && " · Inactive staff"}
                                        </p>
                                    </div>

                                    <div className="w-full lg:max-w-xs">
                                        <label className="mb-2 block text-xs font-medium text-zinc-400">
                                            Find reports by date
                                        </label>
                                        <input
                                            type="date"
                                            value={reportDateFilter}
                                            onChange={(event) => {
                                                setReportDateFilter(
                                                    event.target.value,
                                                );
                                                setSelectedReportIds([]);
                                                setReportPage(1);
                                            }}
                                            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white [color-scheme:dark] outline-none focus:border-violet-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
                                <p className="text-sm font-medium text-zinc-300">
                                    Submitted Work Reports
                                </p>
                                <p className="text-xs text-zinc-500">
                                    {reports.length} report
                                    {reports.length === 1 ? "" : "s"}
                                </p>
                            </div>

                            {!reportsLoading && reports.length > 0 && (
                                <div className="border-b border-zinc-800 p-4 sm:px-5">
                                    <div className="flex flex-col gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 sm:flex-row sm:items-center sm:justify-between">
                                        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                                            <input
                                                type="checkbox"
                                                checked={allReportsSelected}
                                                onChange={toggleAllReportSelection}
                                                disabled={deletingReports}
                                                className="h-4 w-4 rounded border-zinc-600 accent-violet-500"
                                            />
                                            Select all {reports.length} matching reports
                                        </label>

                                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                                            <span className="text-sm text-zinc-400">
                                                {selectedReportIds.filter((id) =>
                                                    reports.some(
                                                        (report) =>
                                                            report.id === id,
                                                    ),
                                                ).length}{" "}
                                                selected
                                            </span>

                                            <button
                                                type="button"
                                                onClick={handleBulkDeleteReports}
                                                disabled={
                                                    selectedReportIds.length ===
                                                        0 || deletingReports
                                                }
                                                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {deletingReports
                                                    ? "Deleting..."
                                                    : "Delete Selected"}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {reportsLoading ? (
                                <div className="p-10 text-center text-sm text-zinc-400">
                                    Loading work reports...
                                </div>
                            ) : visibleReports.length === 0 ? (
                                <div className="p-10 text-center">
                                    <p className="font-medium text-zinc-300">
                                        No work reports found
                                    </p>
                                    <p className="mt-1 text-sm text-zinc-500">
                                        {reportDateFilter
                                            ? "No report submitted on this date."
                                            : "This staff member has no submitted work reports."}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4 bg-zinc-950/40 p-3 sm:p-5">
                                    {visibleReports.map((report) => (
                                        <article
                                            key={report.id}
                                            className="min-w-0 rounded-2xl border border-zinc-700/80 bg-zinc-900 p-4 shadow-sm transition hover:border-zinc-600 sm:p-5"
                                        >
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedReportIds.includes(
                                                            report.id,
                                                        )}
                                                        onChange={() =>
                                                            toggleReportSelection(
                                                                report.id,
                                                            )
                                                        }
                                                        disabled={deletingReports}
                                                        aria-label={`Select work report for ${formatDate(report.date)}`}
                                                        className="h-4 w-4 shrink-0 rounded border-zinc-600 accent-violet-500"
                                                    />

                                                    <h4 className="text-sm font-semibold text-white">
                                                        {formatDate(report.date)}
                                                    </h4>
                                                </div>

                                                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-zinc-500">
                                                    <span>
                                                        In:{" "}
                                                        <span className="font-medium text-zinc-300">
                                                            {formatTime(
                                                                report.checkIn,
                                                            )}
                                                        </span>
                                                    </span>
                                                    <span>
                                                        Out:{" "}
                                                        <span className="font-medium text-zinc-300">
                                                            {formatTime(
                                                                report.checkOut,
                                                            )}
                                                        </span>
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="mt-4 rounded-xl border border-zinc-700/70 bg-zinc-950 p-4">
                                                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-300">
                                                    {report.workReport?.trim() ||
                                                        "No report content."}
                                                </p>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}

                            <Pagination
                                currentPage={Math.min(
                                    reportPage,
                                    totalReportPages,
                                )}
                                totalPages={totalReportPages}
                                onPageChange={setReportPage}
                            />
                        </div>
                    )}
                </div>
            )}

            {deleteConfirmation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-confirmation-title"
                        className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl sm:p-6"
                    >
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v6m4-6v6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </div>

                            <div className="min-w-0 flex-1">
                                <h3
                                    id="delete-confirmation-title"
                                    className="font-semibold text-white"
                                >
                                    Confirm permanent deletion
                                </h3>

                                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                                    {deleteConfirmation.type === "tasks"
                                        ? `You are about to permanently delete ${deleteConfirmation.count} selected task(s) assigned to ${deleteConfirmation.staffName}. This action cannot be undone.`
                                        : `You are about to permanently delete the work report content for ${deleteConfirmation.count} selected date(s) belonging to ${deleteConfirmation.staffName}. Attendance records, check-in, check-out and payroll data will remain unchanged.`}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={() => setDeleteConfirmation(null)}
                                disabled={isDeleting}
                                className="rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={() => void confirmBulkDelete()}
                                disabled={isDeleting}
                                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isDeleting
                                    ? "Deleting..."
                                    : "Yes, permanently delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

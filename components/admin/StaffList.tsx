"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import StaffPayrollAmounts from "./StaffPayrollAmounts";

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
}

export default function StaffList({
    staff,
}: {
    staff: StaffMember[];
}) {
    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState<
        "All" | "Active" | "Inactive"
    >("All");

        const router = useRouter();
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState("");
    const [createdCredentials, setCreatedCredentials] = useState<{
        employeeId: string;
        temporaryPassword: string;
    } | null>(null);

    const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
const [isUpdating, setIsUpdating] = useState(false);
const [updateError, setUpdateError] = useState("");

async function handleEditStaff(
    event: FormEvent<HTMLFormElement>,
    staffId: string,
) {
    event.preventDefault();

    setIsUpdating(true);
    setUpdateError("");

    const formData = new FormData(event.currentTarget);

    const payload = {
        fullName: String(formData.get("fullName") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        designation: String(formData.get("designation") ?? "").trim(),
        joiningDate: String(formData.get("joiningDate") ?? ""),
        salary: String(formData.get("salary") ?? "").trim(),
        salaryType: String(formData.get("salaryType") ?? "MONTHLY"),
    };

    try {
        const response = await fetch(`/api/admin/staff/${staffId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        const result = await response.json();

        if (!response.ok) {
            setUpdateError(
                typeof result.error === "string"
                    ? result.error
                    : "Unable to update staff.",
            );
            return;
        }

        setEditingStaffId(null);
        setUpdateError("");
        router.refresh();
    } catch {
        setUpdateError("Unable to connect. Please try again.");
    } finally {
        setIsUpdating(false);
    }
}

async function handleStaffStatusChange(
    staffId: string,
    isActive: boolean,
) {
    setUpdateError("");
    setIsUpdating(true);

    try {
        const response = await fetch(`/api/admin/staff/${staffId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive }),
        });

        const result = await response.json();

        if (!response.ok) {
            setUpdateError(
                typeof result.error === "string"
                    ? result.error
                    : "Unable to update staff status.",
            );
            return;
        }

        setEditingStaffId(null);
        router.refresh();
    } catch {
        setUpdateError("Unable to connect. Please try again.");
    } finally {
        setIsUpdating(false);
    }
}

    async function handleCreateStaff(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setIsCreating(true);
        setCreateError("");
        setCreatedCredentials(null);

        const form = event.currentTarget;
        const formData = new FormData(form);

        const payload = {
            fullName: String(formData.get("fullName") ?? "").trim(),
            phone: String(formData.get("phone") ?? "").trim(),
            email: String(formData.get("email") ?? "").trim(),
            designation: String(formData.get("designation") ?? "").trim(),
            joiningDate: String(formData.get("joiningDate") ?? ""),
            salary: String(formData.get("salary") ?? "").trim(),
            salaryType: String(formData.get("salaryType") ?? "MONTHLY"),
        };

        try {
            const response = await fetch("/api/admin/staff", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok) {
                setCreateError(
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

            setShowCreateForm(false);
            form.reset();
            router.refresh();
        } catch {
            setCreateError("Unable to connect. Please try again.");
        } finally {
            setIsCreating(false);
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
                        String(value)
                            .toLowerCase()
                            .includes(searchText),
                    ),
            );
        }

        return result;
    }, [staff, search, activeTab]);

    const tabs = ["All", "Active", "Inactive"] as const;

    return (
        <>
           <div className="sticky top-16 z-30 -mx-4 mb-6 flex flex-col gap-3 bg-zinc-950/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:flex-row sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
    <input
        type="text"
        placeholder="Search staff..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 outline-none focus:border-white md:max-w-md"
    />

    <button
        type="button"
        onClick={() => {
            setShowCreateForm((current) => !current);
            setCreateError("");
        }}
        className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200"
    >
        {showCreateForm ? "Close Form" : "+ Add Staff"}
    </button>
</div>

<StaffPayrollAmounts />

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

            {showCreateForm && (
                <form
                    onSubmit={handleCreateStaff}
                    className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                >
                    <h2 className="mb-5 text-lg font-semibold text-white">
                        Add New Staff
                    </h2>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="text-sm text-zinc-300">
                            Full name *
                            <input
                                name="fullName"
                                required
                                maxLength={100}
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Phone *
                            <input
                                name="phone"
                                type="tel"
                                required
                                maxLength={30}
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Email
                            <input
                                name="email"
                                type="email"
                                maxLength={254}
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Designation *
                            <input
                                name="designation"
                                required
                                maxLength={100}
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Joining date *
                            <input
                                name="joiningDate"
                                type="date"
                                required
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Salary
                            <input
                                name="salary"
                                type="number"
                                min="0"
                                step="0.01"
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            />
                        </label>

                        <label className="text-sm text-zinc-300">
                            Salary type
                            <select
                                name="salaryType"
                                defaultValue="MONTHLY"
                                className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                            >
                                <option value="MONTHLY">Monthly</option>
                                <option value="DAILY">Daily</option>
                            </select>
                        </label>
                    </div>

                    {createError && (
                        <p className="mt-4 text-sm text-red-400">
                            {createError}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={isCreating}
                        className="mt-5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isCreating ? "Creating..." : "Create Staff"}
                    </button>
                </form>
            )}

            <div className="mb-6 flex gap-3 overflow-x-auto pb-2">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveTab(tab)}
                        className={`whitespace-nowrap rounded-full px-5 py-2 text-sm font-medium transition ${
                            activeTab === tab
                                ? "bg-white text-black"
                                : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                        }`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            <div className="mb-4 text-sm text-zinc-400">
                {filteredStaff.length} Staff Found
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredStaff.map((member) => (
                    <div
                        key={member.id}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="truncate text-lg font-semibold text-white">
                                    {member.fullName}
                                </h2>
                                <p className="mt-1 text-sm text-zinc-400">
                                    {member.designation}
                                </p>
                            </div>

                            <span
                                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                                    member.isActive
                                        ? "bg-emerald-500/10 text-emerald-400"
                                        : "bg-zinc-800 text-zinc-400"
                                }`}
                            >
                                {member.isActive ? "Active" : "Inactive"}
                            </span>
                        </div>

                        <div className="mt-5 space-y-2 border-t border-zinc-800 pt-4 text-sm">
                            <p className="text-zinc-400">
                                Employee ID:{" "}
                                <span className="text-zinc-200">
                                    {member.employeeId}
                                </span>
                            </p>

                            <p className="text-zinc-400">
                                Phone:{" "}
                                <span className="text-zinc-200">
                                    {member.phone}
                                </span>
                            </p>

                            {member.email && (
                                <p className="break-all text-zinc-400">
                                    Email:{" "}
                                    <span className="text-zinc-200">
                                        {member.email}
                                    </span>
                                </p>
                            )}

                            <p className="text-zinc-400">
                                Joined:{" "}
                                <span className="text-zinc-200">
                                    {new Date(
                                        member.joiningDate,
                                    ).toLocaleDateString("en-IN")}
                                </span>
                            </p>



                                                    {editingStaffId === member.id ? (
                            <form
                                onSubmit={(event) =>
                                    handleEditStaff(event, member.id)
                                }
                                className="mt-5 space-y-4 border-t border-zinc-800 pt-4"
                            >
                                <label className="block text-sm text-zinc-300">
                                    Full name *
                                    <input
                                        name="fullName"
                                        required
                                        maxLength={100}
                                        defaultValue={member.fullName}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Phone *
                                    <input
                                        name="phone"
                                        type="tel"
                                        required
                                        maxLength={30}
                                        defaultValue={member.phone}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Email
                                    <input
                                        name="email"
                                        type="email"
                                        maxLength={254}
                                        defaultValue={member.email ?? ""}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Designation *
                                    <input
                                        name="designation"
                                        required
                                        maxLength={100}
                                        defaultValue={member.designation}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Joining date *
                                    <input
                                        name="joiningDate"
                                        type="date"
                                        required
                                        defaultValue={member.joiningDate.slice(0, 10)}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Salary
                                    <input
                                        name="salary"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        defaultValue={member.salary ?? ""}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    />
                                </label>

                                <label className="block text-sm text-zinc-300">
                                    Salary type
                                    <select
                                        name="salaryType"
                                        defaultValue={member.salaryType}
                                        className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-white"
                                    >
                                        <option value="MONTHLY">Monthly</option>
                                        <option value="DAILY">Daily</option>
                                    </select>
                                </label>

                                {updateError && (
                                    <p className="text-sm text-red-400">
                                        {updateError}
                                    </p>
                                )}

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="submit"
                                        disabled={isUpdating}
                                        className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
                                    >
                                        {isUpdating ? "Saving..." : "Save changes"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={() => {
                                            setEditingStaffId(null);
                                            setUpdateError("");
                                        }}
                                        className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 disabled:opacity-50"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="mt-5 flex flex-wrap gap-2 border-t border-zinc-800 pt-4">
                                <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => {
                                        setEditingStaffId(member.id);
                                        setUpdateError("");
                                    }}
                                    className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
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
                                    className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                                >
                                    {member.isActive ? "Deactivate" : "Activate"}
                                </button>
                            </div>
                        )}

                        
                        </div>
                    </div>
                ))}
            </div>

            {filteredStaff.length === 0 && (
                <div className="py-16 text-center text-zinc-500">
                    No staff found.
                </div>
            )}
        </>
    );
}
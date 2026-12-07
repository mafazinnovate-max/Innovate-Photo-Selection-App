import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import StaffList from "@/components/admin/StaffList";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth-token")?.value;

    if (!token) {
        return null;
    }

    const session = await verifyAuthToken(token);

    if (
        !session ||
        session.role !== "admin" ||
        !session.studioId
    ) {
        return null;
    }

    const staff = await prisma.staff.findMany({
        where: {
            studioId: session.studioId,
        },
        orderBy: {
            createdAt: "desc",
        },
        select: {
            id: true,
            employeeId: true,
            fullName: true,
            phone: true,
            email: true,
            designation: true,
            joiningDate: true,
            isActive: true,
            salary: true,
            salaryType: true,
        },
    });

    const serializedStaff = staff.map((member) => ({
        ...member,
        joiningDate: member.joiningDate.toISOString(),
        salary: member.salary?.toString() ?? null,
    }));

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-bold">Staff</h1>
                <p className="mt-2 text-zinc-400">
                    Manage your studio staff and their details.
                </p>
            </div>

            <StaffList staff={serializedStaff} />
        </div>
    );
}
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import AuthHistoryGuard from "@/components/admin/auth-history-guard";
import PageEntrance from "@/components/admin/page-entrance";
import Sidebar from "@/components/admin/sidebar";
import SubscriptionAlert from "@/components/admin/subscription-alert";
import SubscriptionSessionGuard from "@/components/admin/subscription-session-guard";
import UploadNavigationGuard from "@/components/admin/upload-navigation-guard";
import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Puts the normal admin sidebar around an album page. It mirrors
// app/(admin)/layout.tsx, so the e-album list looks like the Events page
// (sidebar on the left, content on the right). The studio editor does not use
// it and stays full screen.
export default async function AlbumAdminFrame({ children }: { children: ReactNode }) {
  const token = (await cookies()).get("auth-token")?.value;
  if (!token) redirect("/login");

  const session = await verifyAuthToken(token);
  if (!session) redirect("/login");
  if (session.role === "superadmin") redirect("/super-admin/dashboard");
  if (session.role !== "admin" || !session.adminId || !session.studioId) redirect("/login");

  const [subscription, studio] = await Promise.all([
    prisma.subscription.findFirst({
      where: { studioId: session.studioId },
      orderBy: { createdAt: "desc" },
      select: { id: true, startDate: true, endDate: true },
    }),
    prisma.studio.findUnique({
      where: { id: session.studioId },
      select: { isActive: true },
    }),
  ]);
  if (!studio || !studio.isActive) redirect("/login");

  const info = subscription
    ? {
        id: subscription.id,
        startDate: subscription.startDate.toISOString(),
        endDate: subscription.endDate?.toISOString() ?? null,
      }
    : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <UploadNavigationGuard>
        <AuthHistoryGuard />
        <Sidebar subscription={info} />
        <SubscriptionAlert subscription={info} />
        <SubscriptionSessionGuard endDate={info?.endDate ?? null} isActive={studio.isActive} />

        <main className="min-h-screen min-w-0 overflow-x-clip p-4 pt-20 sm:p-6 sm:pt-20 lg:ml-72 lg:px-10 lg:py-8">
          <PageEntrance>{children}</PageEntrance>
        </main>
      </UploadNavigationGuard>
    </div>
  );
}
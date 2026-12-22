"use client";

import Link from "next/link";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useEffect, useState } from "react";
import { useUploadNavigationGuard } from "@/components/admin/upload-navigation-guard";
import PicknnovateLoader from "@/components/admin/picknnovate-loader";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  Settings,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  UserRound,
  FileText,
  ChevronRight,
  Clock,
  ClipboardList,
  IndianRupee,
  ListChecks,
  LucideIcon,
  Receipt,
} from "lucide-react";

interface SubscriptionInfo {
  id: string;
  startDate: string;
  endDate: string | null;
}

const menuItems: {
  name: string;
  href: string;
  icon: LucideIcon;
  expandable?: boolean;
}[] = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Events",
    href: "/events",
    icon: CalendarDays,
  },
  {
    name: "Attendance",
    href: "/attendance",
    icon: CalendarCheck,
    expandable: true,
  },
  {
    name: "Contracts & Quotations",
    href: "/contract",
    icon: FileText,
  },
  {
    name: "Profile",
    href: "/profile",
    icon: UserRound,
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

const attendanceTabs: {
  id: string;
  name: string;
  icon: LucideIcon;
}[] = [
  { id: "attendance", name: "Attendance", icon: CalendarCheck },
  { id: "history", name: "Past History", icon: Clock },
  { id: "leave", name: "Leave Requests", icon: ClipboardList },
  { id: "salary", name: "Salary", icon: IndianRupee },
  { id: "tasks", name: "Tasks", icon: ListChecks },
  { id: "payslips", name: "Payslips", icon: Receipt },
];

const ATTENDANCE_PATH = "/attendance";

export default function Sidebar({
  subscription,
}: {
  subscription?: SubscriptionInfo | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { requestNavigation } = useUploadNavigationGuard();

  const [isOpen, setIsOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [studioName, setStudioName] = useState("Your Studio");

  const [logoZoom, setLogoZoom] = useState(1);
  const [logoPositionX, setLogoPositionX] = useState(0);
  const [logoPositionY, setLogoPositionY] = useState(0);

  const [currentTime, setCurrentTime] = useState<number | null>(null);

  const searchParamsString = searchParams?.toString() ?? "";

  const isAttendanceRoute =
    pathname === ATTENDANCE_PATH ||
    pathname.startsWith(`${ATTENDANCE_PATH}/`);

  const tabParam = isAttendanceRoute
    ? new URLSearchParams(searchParamsString).get("tab")
    : null;

  const activeAttendanceTabId = isAttendanceRoute
    ? attendanceTabs.some((item) => item.id === tabParam)
      ? (tabParam as string)
      : "attendance"
    : null;

  const activeAttendanceTabName =
    attendanceTabs.find((item) => item.id === activeAttendanceTabId)
      ?.name ?? null;

  const [attendanceOpen, setAttendanceOpen] =
    useState(isAttendanceRoute);

  useEffect(() => {
    if (isAttendanceRoute) {
      setAttendanceOpen(true);
    }
  }, [isAttendanceRoute]);

  const getAttendanceHref = (tabId: string) => {
    const params = new URLSearchParams(
      isAttendanceRoute ? searchParamsString : ""
    );

    params.set("tab", tabId);

    return `${ATTENDANCE_PATH}?${params.toString()}`;
  };

  useEffect(() => {
    setIsNavigating(false);
  }, [pathname]);

  useEffect(() => {
    const loadLogo = async () => {
      try {
        const response = await fetch("/api/upload-logo", {
          cache: "no-store",
        });

        if (!response.ok) {
          setLogoUrl(null);
          setLogoLoaded(true);
          return;
        }

        const data = await response.json();

        setStudioName(data.studioName ?? "Your Studio");
        setLogoUrl(data.logoUrl ?? null);

        setLogoZoom(
          typeof data.logoZoom === "number"
            ? data.logoZoom
            : 1
        );

        setLogoPositionX(
          typeof data.logoPositionX === "number"
            ? data.logoPositionX
            : 0
        );

        setLogoPositionY(
          typeof data.logoPositionY === "number"
            ? data.logoPositionY
            : 0
        );

        setLogoLoaded(true);
      } catch (error) {
        console.error("Failed to load studio logo:", error);
        setLogoUrl(null);
        setLogoLoaded(true);
      }
    };

    loadLogo();

    window.addEventListener("studio-logo-changed", loadLogo);

    return () => {
      window.removeEventListener("studio-logo-changed", loadLogo);
    };
  }, []);

  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(Date.now());
    };

    updateTime();

    const interval = window.setInterval(
      updateTime,
      60 * 1000
    );

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const getSubscriptionMessage = () => {
    if (!subscription?.endDate || currentTime === null) {
      return null;
    }

    const endDate = new Date(subscription.endDate);
    const now = new Date(currentTime);

    const remainingDays = Math.ceil(
      (endDate.getTime() - now.getTime()) /
        (1000 * 60 * 60 * 24)
    );

    if (now.getTime() >= endDate.getTime()) {
      return {
        type: "ended" as const,
        text: "Subscription ended",
      };
    }

    if (remainingDays >= 1 && remainingDays <= 4) {
      return {
        type: "warning" as const,
        text: `Subscription ends in ${remainingDays} ${
          remainingDays === 1 ? "day" : "days"
        }`,
      };
    }

    return null;
  };

  const subscriptionMessage = getSubscriptionMessage();

  const desktopLogoSize = 96;
  const mobileLogoSize = 44;

  const desktopScale = desktopLogoSize / 176;
  const mobileScale = mobileLogoSize / 176;

  const desktopPositionX = logoPositionX * desktopScale;
  const desktopPositionY = logoPositionY * desktopScale;

  const mobilePositionX = logoPositionX * mobileScale;
  const mobilePositionY = logoPositionY * mobileScale;

  const desktopPadding = desktopLogoSize * (16 / 176);
  const mobilePadding = mobileLogoSize * (16 / 176);

  const logout = async () => {
    try {
      await fetch("/api/logout", {
        method: "POST",
      });

      localStorage.removeItem("studioLogo");
      localStorage.removeItem("studioLogoZoom");
      localStorage.removeItem("studioLogoPositionX");
      localStorage.removeItem("studioLogoPositionY");

      window.location.href = "/login";
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to log out. Please try again.");
    }
  };

  const attendanceSubtitle = attendanceOpen
    ? `${attendanceTabs.length} sections`
    : activeAttendanceTabName;

  return (
    <>
      {isNavigating && (
        <div
          className="fixed bottom-0 left-0 right-0 top-16 z-30 flex items-center justify-center bg-black lg:left-72 lg:top-0"
          role="status"
          aria-label="Loading page"
        >
          <PicknnovateLoader />
        </div>
      )}

      {/* Mobile Header */}
      <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          className="shrink-0 rounded-lg p-2 text-zinc-300 transition-all duration-300 hover:scale-105 hover:bg-zinc-800 hover:text-white active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
        >
          <Menu size={24} />
        </button>

        <Link
          href="/settings#branding"
          aria-label="Manage studio branding"
          onClick={(event) => {
            const blocked = requestNavigation(() => {
              router.push("/settings#branding");
            });

            if (blocked) {
              event.preventDefault();
            }
          }}
          className="flex min-w-0 max-w-[220px] items-center gap-3 transition-opacity duration-300 hover:opacity-80"
        >
          {logoLoaded && logoUrl ? (
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 shadow-md transition-all duration-300 hover:border-zinc-500 hover:shadow-lg">
              <img
                src={logoUrl}
                alt="Studio logo"
                width={44}
                height={44}
                draggable={false}
                className="h-full w-full object-contain"
                style={{
                  padding: `${mobilePadding}px`,
                  transform: `translate(${mobilePositionX}px, ${mobilePositionY}px) scale(${logoZoom})`,
                }}
              />
            </div>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-zinc-700 bg-zinc-900 text-xl text-zinc-500">
              +
            </div>
          )}

          <span className="min-w-0 max-w-[165px] break-words text-center text-[11px] font-semibold uppercase leading-[15px] tracking-[0.13em] text-zinc-200 sm:max-w-[210px] sm:text-[12px] sm:leading-4">
            {studioName}
          </span>
        </Link>
      </header>

      {/* Mobile Overlay */}
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-zinc-800 bg-zinc-950 transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        {/* Branding */}
        <div className="relative flex min-h-[190px] flex-col items-center justify-center px-6 py-7">
          <Link
            href="/settings#branding"
            aria-label="Manage studio branding"
            onClick={(event) => {
              const blocked = requestNavigation(() => {
                router.push("/settings#branding");
              });

              if (blocked) {
                event.preventDefault();
              }
            }}
            className="group flex flex-col items-center"
          >
            {logoLoaded && logoUrl ? (
              <div className="relative h-24 w-24 overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 shadow-xl transition-all duration-300 group-hover:scale-[1.04] group-hover:border-zinc-500 group-hover:shadow-2xl motion-reduce:transform-none motion-reduce:transition-none">
                <img
                  src={logoUrl}
                  alt="Studio logo"
                  width={96}
                  height={96}
                  draggable={false}
                  className="h-full w-full object-contain"
                  style={{
                    padding: `${desktopPadding}px`,
                    transform: `translate(${desktopPositionX}px, ${desktopPositionY}px) scale(${logoZoom})`,
                  }}
                />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-zinc-700 bg-zinc-900 text-3xl text-zinc-500 transition-all duration-300 group-hover:scale-[1.04] group-hover:border-zinc-500 group-hover:bg-zinc-800 group-hover:text-white motion-reduce:transform-none motion-reduce:transition-none">
                +
              </div>
            )}

            <div className="mt-4 w-full max-w-[220px] text-center">
              <h2 className="w-full break-words text-center text-[15px] font-semibold uppercase leading-6 tracking-[0.18em] text-white">
                {studioName}
              </h2>

              <div className="mx-auto mt-3 h-px w-10 bg-zinc-700 transition-all duration-300 group-hover:w-16 group-hover:bg-emerald-500" />
            </div>

            {!logoUrl && logoLoaded && (
              <span className="mt-2 text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500 transition-colors duration-300 group-hover:text-zinc-300">
                Add Logo
              </span>
            )}
          </Link>

          {/* Mobile Close */}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 transition-all duration-300 hover:rotate-90 hover:bg-zinc-800 hover:text-white motion-reduce:transform-none motion-reduce:transition-none lg:hidden"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto p-4 pt-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
            Admin
          </p>

          <nav className="space-y-1" aria-label="Admin navigation">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const isActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/events" && pathname.startsWith("/album/")); // e-album pages belong to Events

              if (item.expandable) {
                return (
                  <div key={item.name}>
                    <button
                      type="button"
                      onClick={() =>
                        setAttendanceOpen((open) => !open)
                      }
                      aria-expanded={attendanceOpen}
                      aria-controls="attendance-subnav"
                      className={`group relative flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition-all duration-300 ease-out focus-visible:ring-2 focus-visible:ring-emerald-500/60 motion-reduce:transform-none motion-reduce:transition-none ${
                        isAttendanceRoute
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-400 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-zinc-900/80 hover:text-white hover:shadow-[0_8px_22px_rgba(255,255,255,0.05)]"
                      }`}
                    >
                      {!isAttendanceRoute && (
                        <span className="pointer-events-none absolute inset-y-0 -left-full z-0 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent transition-all duration-700 group-hover:left-[120%]" />
                      )}

                      <Icon
                        size={18}
                        className={`relative z-10 shrink-0 transition-all duration-300 motion-reduce:transform-none motion-reduce:transition-none ${
                          isAttendanceRoute
                            ? "text-emerald-400"
                            : "group-hover:scale-110 group-hover:-rotate-3 group-hover:text-emerald-300"
                        }`}
                      />

                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block truncate">
                          {item.name}
                        </span>

                        {attendanceSubtitle && (
                          <span className="mt-0.5 block truncate text-[11.5px] font-normal text-zinc-400">
                            {attendanceSubtitle}
                          </span>
                        )}
                      </span>

                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className={`relative z-10 shrink-0 text-zinc-400 transition-transform duration-300 motion-reduce:transition-none ${
                          attendanceOpen ? "rotate-90" : ""
                        }`}
                      />
                    </button>

                    {/* Nested Attendance sections */}
                    <div
                      id="attendance-subnav"
                      aria-hidden={!attendanceOpen}
                      className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
                        attendanceOpen
                          ? "grid-rows-[1fr]"
                          : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="relative mb-2 ml-[22px] mt-1 space-y-0.5 border-l border-zinc-800 pl-3">
                          {attendanceTabs.map((tab) => {
                            const TabIcon = tab.icon;
                            const isTabActive =
                              activeAttendanceTabId === tab.id;
                            const href = getAttendanceHref(tab.id);

                            return (
                              <Link
                                key={tab.id}
                                href={href}
                                tabIndex={attendanceOpen ? 0 : -1}
                                aria-current={
                                  isTabActive ? "page" : undefined
                                }
                                onClick={(event) => {
                                  const blocked = requestNavigation(() => {
                                    setIsOpen(false);

                                    if (!isAttendanceRoute) {
                                      setIsNavigating(true);
                                    }

                                    router.push(href);
                                  });

                                  if (blocked) {
                                    event.preventDefault();
                                    return;
                                  }

                                  setIsOpen(false);

                                  if (!isAttendanceRoute) {
                                    setIsNavigating(true);
                                  }
                                }}
                                className={`group relative flex min-h-10 items-center gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 text-[13px] font-medium outline-none transition-all duration-300 ease-out focus-visible:ring-2 focus-visible:ring-emerald-500/60 motion-reduce:transform-none motion-reduce:transition-none ${
                                  isTabActive
                                    ? "bg-emerald-500/10 text-emerald-400"
                                    : "text-zinc-400 hover:translate-x-1 hover:bg-zinc-900/80 hover:text-white hover:shadow-[0_5px_16px_rgba(255,255,255,0.04)]"
                                }`}
                              >
                                {!isTabActive && (
                                  <span className="pointer-events-none absolute inset-y-0 -left-full z-0 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent transition-all duration-700 group-hover:left-[120%]" />
                                )}

                                {isTabActive && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute -left-4 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-500 ring-4 ring-zinc-950"
                                  />
                                )}

                                <TabIcon
                                  size={16}
                                  className={`relative z-10 shrink-0 transition-all duration-300 motion-reduce:transform-none motion-reduce:transition-none ${
                                    isTabActive
                                      ? ""
                                      : "group-hover:scale-110 group-hover:-rotate-3 group-hover:text-emerald-300"
                                  }`}
                                />

                                <span className="relative z-10 min-w-0 truncate transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none">
                                  {tab.name}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(event) => {
                    const blocked = requestNavigation(() => {
                      setIsOpen(false);

                      if (pathname !== item.href) {
                        setIsNavigating(true);
                      }

                      router.push(item.href);
                    });

                    if (blocked) {
                      event.preventDefault();
                      return;
                    }

                    setIsOpen(false);

                    if (pathname !== item.href) {
                      setIsNavigating(true);
                    }
                  }}
                  className={`group relative flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium outline-none transition-all duration-300 ease-out focus-visible:ring-2 focus-visible:ring-emerald-500/60 motion-reduce:transform-none motion-reduce:transition-none ${
                    isActive
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-400 hover:-translate-y-1 hover:scale-[1.03] hover:bg-zinc-900 hover:text-white hover:shadow-[0_12px_30px_rgba(255,255,255,0.08)]"
                  }`}
                >
                  {!isActive && (
                    <span className="pointer-events-none absolute inset-y-0 -left-full z-0 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/[0.08] to-transparent transition-all duration-700 group-hover:left-[120%]" />
                  )}

                  <Icon
                    size={18}
                    className={`relative z-10 shrink-0 transition-all duration-300 motion-reduce:transform-none motion-reduce:transition-none ${
                      isActive
                        ? "text-emerald-400"
                        : "group-hover:scale-125 group-hover:-rotate-3 group-hover:text-emerald-300"
                    }`}
                  />

                  <span className="relative z-10 min-w-0 truncate transition-all duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none">
                    {item.name}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Subscription Countdown */}
          {subscriptionMessage && (
            <>
              <div
                className={`mt-6 rounded-xl border p-3 ${
                  subscriptionMessage.type === "ended"
                    ? "border-red-500/30 bg-red-500/10"
                    : "border-amber-500/30 bg-amber-500/10"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    size={17}
                    className={`mt-0.5 shrink-0 ${
                      subscriptionMessage.type === "ended"
                        ? "text-red-400"
                        : "text-amber-400"
                    }`}
                  />

                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        subscriptionMessage.type === "ended"
                          ? "text-red-400"
                          : "text-amber-400"
                      }`}
                    >
                      {subscriptionMessage.text}
                    </p>

                    <p className="mt-1 text-[10px] leading-4 text-zinc-500">
                      Please contact the administrator
                      to renew your subscription.
                    </p>
                  </div>
                </div>
              </div>

              {subscriptionMessage.type === "warning" &&
                (() => {
                  const endDate = subscription?.endDate
                    ? new Date(subscription.endDate)
                    : null;

                  const now = currentTime
                    ? new Date(currentTime)
                    : null;

                  const remainingDays =
                    endDate && now
                      ? Math.ceil(
                          (endDate.getTime() - now.getTime()) /
                            (1000 * 60 * 60 * 24)
                        )
                      : null;

                  return (
                    remainingDays !== null &&
                    remainingDays >= 1 &&
                    remainingDays <= 3
                  );
                })() && (
                  <div className="mt-2 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.07] p-3 shadow-[0_0_20px_rgba(34,211,238,0.05)]">
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10">
                        <span className="text-sm text-cyan-400">
                          →
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-cyan-300">
                          Ready to continue with Picknnovate?
                        </p>

                        <p className="mt-1 text-[10px] leading-4 text-zinc-400">
                          Renew your subscription before it
                          expires.
                        </p>

                        <div className="mt-2.5 space-y-1">
                          <a
                            href="tel:+918438430504"
                            className="block text-[10px] font-semibold text-cyan-400 transition hover:text-cyan-300"
                          >
                            +91 84384 30504
                          </a>

                          <a
                            href="tel:+918925363228"
                            className="block text-[10px] font-semibold text-cyan-400 transition hover:text-cyan-300"
                          >
                            +91 89253 63228
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
            </>
          )}
        </div>

        {/* Logout */}
        <div className="border-t border-zinc-800 p-4">
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400 shadow-lg shadow-red-950/10 transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.03] hover:border-red-400/60 hover:bg-red-500 hover:text-white hover:shadow-[0_12px_30px_rgba(239,68,68,0.25)] active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none"
          >
            <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/20 to-transparent transition-all duration-700 group-hover:left-[120%]" />

            <LogOut
              size={16}
              className="relative z-10 transition-all duration-300 group-hover:scale-125 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
            />

            <span className="relative z-10 transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none">
              Logout
            </span>
          </button>
        </div>
      </aside>

      {/* Logout Confirmation */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <h2 className="text-xl font-semibold text-white">
              Logout Confirmation
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              Are you sure you want to logout?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-900 hover:text-white"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  const blocked = requestNavigation(() => {
                    void logout();
                  });

                  if (!blocked) {
                    void logout();
                  }
                }}
                className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-600"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
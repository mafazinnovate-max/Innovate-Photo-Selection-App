"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Inter, Space_Grotesk } from "next/font/google";

import StaffLogout from "./StaffLogout";
import { display } from "./ui";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({
    subsets: ["latin"],
    variable: "--font-grotesk",
});

type TabId = "attendance" | "leave" | "tasks" | "salary" | "payslips" | "profile";

// Same logo crop math as the admin Settings page: offsets are saved against a
// 176px reference circle, then scaled to the circle's rendered size.
const LOGO_REF_SIZE = 176;
const LOGO_SIZE = 80;
const LOGO_CROP_SCALE = LOGO_SIZE / LOGO_REF_SIZE;

const ICON_PROPS = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    className: "h-[22px] w-[22px]",
} as const;

const TABS: { id: TabId; label: string; icon: ReactNode }[] = [
    {
        id: "attendance",
        label: "Attendance",
        icon: (
            <svg {...ICON_PROPS}>
                <rect x="3" y="4" width="18" height="17" rx="2" />
                <path d="M8 2v4M16 2v4M3 10h18M9 15l2 2 4-4" />
            </svg>
        ),
    },
    {
        id: "leave",
        label: "Leave",
        icon: (
            <svg {...ICON_PROPS}>
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                <path d="M14 3v6h6M8 14h8M8 18h5" />
            </svg>
        ),
    },

    {
    id: "tasks",
    label: "Tasks",
    icon: (
        <svg {...ICON_PROPS}>
            <path d="m5 12 4 4L19 6" />
            <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />
        </svg>
    ),
},
    {
        id: "salary",
        label: "Salary",
        icon: (
            <svg {...ICON_PROPS}>
                <path d="M6 4h12M6 9h12M9 4c4 0 6 2 6 5s-2 5-6 5l6 6" />
            </svg>
        ),
    },
    {
        id: "payslips",
        label: "Payslips",
        icon: (
            <svg {...ICON_PROPS}>
                <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
                <path d="M9 8h6M9 12h6" />
            </svg>
        ),
    },
    {
        id: "profile",
        label: "Profile",
        icon: (
            <svg {...ICON_PROPS}>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
        ),
    },
];

function isTab(value: string): value is TabId {
    return TABS.some((tab) => tab.id === value);
}

type Props = {
    fullName: string;
    employeeId: string;
    studioName: string;
    studioLogoUrl: string | null;
    logoZoom?: number | null;
    logoPositionX?: number | null;
    logoPositionY?: number | null;
    greeting: string;
    monthLabel: string;
    attendance: ReactNode;
    leave: ReactNode;
    salary: ReactNode;
    payslips: ReactNode;
    profile: ReactNode;
    tasks: ReactNode;
};

export default function StaffShell({
    fullName,
    employeeId,
    studioName,
    studioLogoUrl,
    logoZoom,
    logoPositionX,
    logoPositionY,
    greeting,
    monthLabel,
    attendance,
    leave,
    salary,
    payslips,
    profile,
    tasks,
}: Props) {
    const [tab, setTab] = useState<TabId>("attendance");
    const [logoFailed, setLogoFailed] = useState(false);

    // Keep the active tab in sync with the URL hash (#attendance, #leave, #salary).
    useEffect(() => {
        function syncFromHash() {
            const hash = window.location.hash.slice(1);
            setTab(isTab(hash) ? hash : "attendance");
            window.scrollTo(0, 0);
        }

        syncFromHash();
        window.addEventListener("hashchange", syncFromHash);

        return () => window.removeEventListener("hashchange", syncFromHash);
    }, []);

    // Border glow that follows the pointer and lights up nearby cards.
    useEffect(() => {
        const RANGE = 150;

        function onMove(event: PointerEvent) {
            document
                .querySelectorAll<HTMLElement>(".glow-card")
                .forEach((el) => {
                    if (!el.offsetParent) return;

                    const r = el.getBoundingClientRect();
                    const dx = Math.max(
                        r.left - event.clientX,
                        0,
                        event.clientX - r.right,
                    );
                    const dy = Math.max(
                        r.top - event.clientY,
                        0,
                        event.clientY - r.bottom,
                    );
                    const intensity = Math.max(
                        0,
                        1 - Math.hypot(dx, dy) / RANGE,
                    );

                    el.style.setProperty("--gx", `${event.clientX - r.left}px`);
                    el.style.setProperty("--gy", `${event.clientY - r.top}px`);
                    el.style.setProperty("--gi", intensity.toFixed(3));
                });
        }

        function clear() {
            document
                .querySelectorAll<HTMLElement>(".glow-card")
                .forEach((el) => el.style.setProperty("--gi", "0"));
        }

        document.addEventListener("pointermove", onMove);
        document.documentElement.addEventListener("mouseleave", clear);

        return () => {
            document.removeEventListener("pointermove", onMove);
            document.documentElement.removeEventListener("mouseleave", clear);
        };
    }, []);

    const heading: Record<TabId, { title: string; subtitle: string }> = {
        attendance: { title: "Attendance", subtitle: greeting },
        leave: {
            title: "Leave management",
            subtitle: "Request time off and track approvals",
        },
        salary: {
            title: "Salary details",
            subtitle: `Your pay for ${monthLabel}`,
        },
        payslips: {
            title: "Payslips",
            subtitle: "Your published monthly payslips",
        },
        profile: {
            title: "Profile",
            subtitle: "Your details and account security",
        },
        tasks: {
    title: "My Tasks",
    subtitle: "View and track your assigned tasks",
},
    };

    const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

    const showLogo = Boolean(studioLogoUrl) && !logoFailed;
    const studioInitial = (studioName.trim()[0] ?? "V").toUpperCase();

    return (
        <div
            className={`staff-theme ${inter.variable} ${grotesk.variable} flex min-h-screen bg-[var(--sp-bg)] font-[family-name:var(--font-inter)] text-[var(--sp-tx)] antialiased`}
        >
            <aside
                aria-label="Staff navigation"
                className="fixed inset-x-0 bottom-0 z-20 flex h-[calc(68px+env(safe-area-inset-bottom,0px))] items-center border-t border-[var(--sp-b)] bg-[var(--sp-s)] px-2 pb-[env(safe-area-inset-bottom,0px)] min-[900px]:sticky min-[900px]:top-0 min-[900px]:h-screen min-[900px]:w-[104px] min-[900px]:flex-none min-[900px]:flex-col min-[900px]:justify-between min-[900px]:border-r min-[900px]:border-t-0 min-[900px]:bg-[var(--sp-bg)] min-[900px]:px-0 min-[900px]:py-6"
            >
                <div className="flex flex-1 items-center min-[900px]:flex-none min-[900px]:flex-col min-[900px]:gap-7">
                    <div
                        title={studioName || undefined}
                        className="hidden w-[96px] flex-col items-center gap-2 min-[900px]:flex"
                    >
                        <div
                            role="img"
                            aria-label={studioName ? `${studioName} logo` : "Studio logo"}
                            className={`${display} flex h-[80px] w-[80px] items-center justify-center overflow-hidden rounded-full text-[30px] font-bold ${
                                showLogo
                                    ? "border border-[var(--sp-b)] bg-[var(--sp-s)]"
                                    : "bg-[var(--sp-y)] text-[var(--sp-bg)]"
                            }`}
                        >
                            {showLogo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={studioLogoUrl as string}
                                    alt=""
                                    onError={() => setLogoFailed(true)}
                                    className="pointer-events-none h-full w-full select-none object-contain p-[9%] will-change-transform"
                                    draggable={false}
                                    style={{
                                        transform: `translate(${(logoPositionX ?? 0) * LOGO_CROP_SCALE}px, ${(logoPositionY ?? 0) * LOGO_CROP_SCALE}px) scale(${logoZoom ?? 1})`,
                                    }}
                                />
                            ) : (
                                studioInitial
                            )}
                        </div>

                        {studioName && (
                            <span
                                className={`${display} line-clamp-2 w-full break-words text-center text-[10px] font-semibold uppercase leading-tight tracking-[0.14em]`}
                            >
                                {studioName}
                            </span>
                        )}
                    </div>

                    <nav className="flex flex-1 gap-1.5 min-[900px]:flex-none min-[900px]:flex-col">
                        {TABS.map((item) => {
                            const active = tab === item.id;

                            return (
                                <a
                                    key={item.id}
                                    href={`#${item.id}`}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex flex-1 flex-col items-center gap-1.5 rounded-2xl py-2 text-[10px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sp-y)] motion-reduce:transition-none min-[900px]:w-[72px] min-[900px]:flex-none min-[900px]:py-3 min-[900px]:text-[11px] ${
                                        active
                                            ? "bg-[rgba(255,201,60,.12)] text-[var(--sp-y)]"
                                            : "text-[var(--sp-mu)] hover:bg-[var(--sp-s)]"
                                    }`}
                                >
                                    {item.icon}
                                    {item.label}
                                </a>
                            );
                        })}
                    </nav>
                </div>

                <StaffLogout />
            </aside>

            <main className="min-w-0 mx-auto max-w-[1440px] flex-1 px-4 pb-[calc(100px+env(safe-area-inset-bottom,0px))] pt-5 min-[900px]:px-11 min-[900px]:pb-12 min-[900px]:pt-9">
                <header className="mb-[22px] flex items-end justify-between gap-4">
                    <div>
                        <h1
                            className={`${display} text-[28px] font-bold min-[900px]:text-4xl`}
                        >
                            {heading[tab].title}
                        </h1>
                        <p className="mt-1.5 text-[15px] text-[var(--sp-mu)]">
                            {heading[tab].subtitle}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 rounded-full border border-[var(--sp-b)] bg-[var(--sp-s)] p-1 min-[900px]:py-2 min-[900px]:pl-2 min-[900px]:pr-4">
                        <div
                            aria-hidden="true"
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--sp-s2)] text-[13px] font-semibold text-[var(--sp-y)]"
                        >
                            {initials}
                        </div>
                        <div className="hidden min-[900px]:block">
                            <b className="block text-[13px] font-medium">
                                {fullName}
                            </b>
                            <small className="text-[11px] text-[var(--sp-mu)]">
                                {employeeId}
                            </small>
                        </div>
                    </div>
                </header>

                {/* All three stay mounted so data and form state survive tab switches. */}
                <section hidden={tab !== "attendance"}>{attendance}</section>
                <section hidden={tab !== "tasks"}>{tasks}</section>
                <section hidden={tab !== "leave"}>{leave}</section>
                <section hidden={tab !== "salary"}>{salary}</section>
                <section hidden={tab !== "payslips"}>{payslips}</section>
                <section hidden={tab !== "profile"}>{profile}</section>
            </main>
        </div>
    );
}
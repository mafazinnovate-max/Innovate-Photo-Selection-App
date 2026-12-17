"use client";

import { useRef } from "react";

const RIBBON = "M110 45 C65 90 120 125 105 165 C90 205 145 235 195 270";
const RIBBON_ECHO = "M125 40 C85 90 140 125 125 165 C115 205 160 235 215 265";

// Fine light dust: position (% of stage), size (px), drift, duration, delay
const DUST = [
    { x: 14, y: 22, s: 6, dx: 16, dy: -22, t: 5.2, d: 0 },
    { x: 86, y: 34, s: 4, dx: -14, dy: 18, t: 6.4, d: 0.6 },
    { x: 30, y: 84, s: 4, dx: 12, dy: -16, t: 4.8, d: 1.1 },
    { x: 72, y: 88, s: 3, dx: -10, dy: -20, t: 5.8, d: 0.3 },
    { x: 8, y: 58, s: 3, dx: 14, dy: 12, t: 6.9, d: 1.8 },
    { x: 92, y: 66, s: 5, dx: -16, dy: -14, t: 5.5, d: 0.9 },
    { x: 50, y: 6, s: 3, dx: 8, dy: 18, t: 7.2, d: 2.2 },
    { x: 60, y: 96, s: 3, dx: -8, dy: -18, t: 6.1, d: 1.4 },
    { x: 22, y: 40, s: 2, dx: 10, dy: -12, t: 4.6, d: 2.6 },
    { x: 80, y: 12, s: 2, dx: -12, dy: 14, t: 5.9, d: 0.2 },
];

export default function Loading() {
    const rootRef = useRef<HTMLDivElement>(null);

    // Gentle mouse / touch parallax, layers move by different depths
    const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const el = rootRef.current;
        if (!el) return;
        const mx = (e.clientX / window.innerWidth - 0.5) * 2;
        const my = (e.clientY / window.innerHeight - 0.5) * 2;
        el.style.setProperty("--mx", mx.toFixed(3));
        el.style.setProperty("--my", my.toFixed(3));
    };

    return (
        <div
            ref={rootRef}
            onPointerMove={onMove}
            role="status"
            aria-live="polite"
            className="ld-root relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#151719]"
        >
            {/* Atmosphere */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(255,201,40,0.11),transparent_58%)]" />
            <div className="ld-px absolute" style={{ ["--d" as string]: -10 }}>
                <div className="ld-breathe h-[460px] w-[460px] rounded-full bg-[#FFC928]/[0.055] blur-[120px]" />
            </div>

            {/* Stage */}
            <div className="relative h-[340px] w-[340px]">

                {/* Back glass frame, left */}
                <div className="ld-px absolute inset-0 flex items-center justify-center" style={{ ["--d" as string]: -14 }}>
                    <div className="ld-card-a relative h-[210px] w-[156px] overflow-hidden rounded-[26px] border border-white/[0.09] bg-gradient-to-br from-white/[0.07] to-white/[0.01] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-sm">
                        <div className="ld-shine absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-white/[0.10] to-transparent" />
                    </div>
                </div>

                {/* Back glass frame, right (gold tint) */}
                <div className="ld-px absolute inset-0 flex items-center justify-center" style={{ ["--d" as string]: 14 }}>
                    <div className="ld-card-b relative h-[210px] w-[156px] overflow-hidden rounded-[26px] border border-[#FFC928]/25 bg-gradient-to-br from-[#FFC928]/[0.10] to-[#FFC928]/[0.01] shadow-[0_30px_80px_-20px_rgba(255,201,40,0.2)] backdrop-blur-sm">
                        <div className="ld-shine ld-shine-late absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-[#FFE49A]/[0.14] to-transparent" />
                    </div>
                </div>

                {/* Front frame: a photo that "develops" */}
                <div className="ld-px absolute inset-0 flex items-center justify-center" style={{ ["--d" as string]: 6 }}>
                    <div className="ld-front relative h-[214px] w-[160px] overflow-hidden rounded-[24px] border border-white/[0.12] bg-[#111315] shadow-[0_40px_90px_-25px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,201,40,0.06)]">

                        {/* The scene */}
                        <div className="ld-photo absolute inset-0 bg-gradient-to-b from-[#1b1e22] via-[#2b2412] to-[#7a5810]">
                            <div className="absolute left-1/2 top-[40%] h-[88px] w-[88px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#FFF1B8_0%,#FFC928_42%,rgba(255,201,40,0)_72%)]" />
                            <div className="absolute -left-12 bottom-[34px] h-28 w-[150%] rounded-[50%] bg-[#1a1c1f]" />
                            <div className="absolute -right-16 -bottom-10 h-32 w-[140%] rounded-[50%] bg-[#0e1012]" />
                            <div className="absolute -left-20 -bottom-14 h-28 w-[120%] rounded-[50%] bg-[#090a0b]" />
                        </div>

                        {/* Scanning light that reveals the photo */}
                        <div className="ld-scan absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#FFE49A] to-transparent shadow-[0_0_18px_3px_rgba(255,201,40,0.7)]" />

                        {/* Focus corners that lock in */}
                        <span className="ld-brk absolute left-3 top-3 h-4 w-4 rounded-tl-md border-l-2 border-t-2 border-[#FFC928]" />
                        <span className="ld-brk absolute right-3 top-3 h-4 w-4 rounded-tr-md border-r-2 border-t-2 border-[#FFC928]" />
                        <span className="ld-brk absolute bottom-3 left-3 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-[#FFC928]" />
                        <span className="ld-brk absolute bottom-3 right-3 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-[#FFC928]" />

                        {/* Capture flash */}
                        <div className="ld-flash absolute inset-0 bg-white" />
                    </div>
                </div>

                {/* Ribbon of light that traces itself */}
                <div className="ld-px absolute inset-0" style={{ ["--d" as string]: 20 }}>
                    <svg viewBox="0 0 300 300" className="h-full w-full overflow-visible" fill="none">
                        <defs>
                            <linearGradient id="ldGold" x1="70" y1="30" x2="220" y2="270" gradientUnits="userSpaceOnUse">
                                <stop offset="0" stopColor="#FFF1B8" />
                                <stop offset="0.45" stopColor="#FFC928" />
                                <stop offset="1" stopColor="#D99B00" />
                            </linearGradient>
                            <filter id="ldBlur" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="420">
                                <feGaussianBlur stdDeviation="10" />
                            </filter>
                        </defs>

                        <path d={RIBBON} stroke="#FFC928" strokeOpacity="0.16" strokeWidth="1.5" strokeLinecap="round" />

                        <path className="ld-trace" pathLength={1} d={RIBBON} stroke="#FFC928" strokeOpacity="0.6" strokeWidth="24" strokeLinecap="round" filter="url(#ldBlur)" />
                        <path className="ld-trace" pathLength={1} d={RIBBON} stroke="url(#ldGold)" strokeWidth="9" strokeLinecap="round" />
                        <path className="ld-trace" pathLength={1} d={RIBBON} stroke="#FFF8DC" strokeWidth="2.5" strokeLinecap="round" />
                        <path className="ld-trace ld-trace-echo" pathLength={1} d={RIBBON_ECHO} stroke="#FFE49A" strokeOpacity="0.75" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Light dust */}
                <div className="ld-px pointer-events-none absolute inset-0" style={{ ["--d" as string]: 34 }}>
                    {DUST.map((p, i) => (
                        <span
                            key={i}
                            className="ld-dust absolute rounded-full bg-[#FFE49A] shadow-[0_0_16px_#FFC928]"
                            style={{
                                left: `${p.x}%`,
                                top: `${p.y}%`,
                                width: p.s,
                                height: p.s,
                                ["--dx" as string]: `${p.dx}px`,
                                ["--dy" as string]: `${p.dy}px`,
                                animationDuration: `${p.t}s`,
                                animationDelay: `${p.d}s`,
                            }}
                        />
                    ))}
                </div>
            </div>

            {/* Rotating message + hairline */}
            <div className="relative mt-4 flex flex-col items-center gap-5">
                <div className="relative h-5 w-64">
                    <p className="ld-msg absolute inset-0 text-center text-[13px] font-light tracking-[0.22em] text-white/65">Preparing your gallery</p>
                    <p className="ld-msg absolute inset-0 text-center text-[13px] font-light tracking-[0.22em] text-white/65" style={{ animationDelay: "3s" }}>Arranging your moments</p>
                    <p className="ld-msg absolute inset-0 text-center text-[13px] font-light tracking-[0.22em] text-white/65" style={{ animationDelay: "6s" }}>Almost ready</p>
                </div>
                <div className="relative h-px w-44 overflow-hidden rounded-full bg-white/10">
                    <div className="ld-bar absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[#FFC928] to-transparent" />
                </div>
            </div>
            <span className="sr-only">Loading</span>

            {/* Film grain + vignette */}
            <div className="ld-grain pointer-events-none absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.5)_100%)]" />

            <style>{`
                .ld-root { animation: ldIn 1s ease-out both; }
                @keyframes ldIn { from { opacity: 0; } to { opacity: 1; } }

                /* Parallax wrapper */
                .ld-px {
                    transform: translate3d(calc(var(--mx, 0) * var(--d, 0) * 1px), calc(var(--my, 0) * var(--d, 0) * 1px), 0);
                    transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1);
                }

                .ld-breathe { animation: ldBreathe 6s ease-in-out infinite; }
                @keyframes ldBreathe {
                    0%, 100% { opacity: 0.6; transform: scale(0.92); }
                    50%      { opacity: 1;   transform: scale(1.08); }
                }

                /* Back glass frames drift */
                .ld-card-a { animation: ldCardA 7s ease-in-out infinite; }
                .ld-card-b { animation: ldCardB 8s ease-in-out infinite; }
                @keyframes ldCardA {
                    0%, 100% { transform: translate(-40px, 8px) rotate(-14deg); }
                    50%      { transform: translate(-52px, -8px) rotate(-19deg); }
                }
                @keyframes ldCardB {
                    0%, 100% { transform: translate(40px, -8px) rotate(12deg); }
                    50%      { transform: translate(52px, 8px) rotate(17deg); }
                }

                .ld-shine { animation: ldShine 4.8s cubic-bezier(0.6, 0, 0.3, 1) infinite; }
                .ld-shine-late { animation-delay: 0.6s; }
                @keyframes ldShine {
                    0%        { transform: translateX(0) skewX(-18deg); }
                    60%, 100% { transform: translateX(260%) skewX(-18deg); }
                }

                /* Front frame floats gently */
                .ld-front { animation: ldFront 6s ease-in-out infinite; }
                @keyframes ldFront {
                    0%, 100% { transform: translateY(4px); }
                    50%      { transform: translateY(-6px); }
                }

                /* Photo develops: dark and blurred, then sharp and golden */
                .ld-photo { animation: ldDevelop 4.8s cubic-bezier(0.5, 0, 0.2, 1) infinite; }
                @keyframes ldDevelop {
                    0%   { filter: blur(16px) brightness(0.35) saturate(0); transform: scale(1.12); opacity: 0; }
                    8%   { opacity: 1; }
                    70%  { filter: blur(0) brightness(1) saturate(1); transform: scale(1); opacity: 1; }
                    92%  { filter: blur(0) brightness(1) saturate(1); transform: scale(1); opacity: 1; }
                    100% { filter: blur(10px) brightness(0.5) saturate(0.3); transform: scale(1.06); opacity: 0; }
                }

                .ld-scan { animation: ldScan 4.8s cubic-bezier(0.5, 0, 0.2, 1) infinite; }
                @keyframes ldScan {
                    0%   { top: 0%; opacity: 0; }
                    6%   { opacity: 1; }
                    70%  { top: 100%; opacity: 1; }
                    74%, 100% { top: 100%; opacity: 0; }
                }

                .ld-brk { animation: ldBrk 4.8s ease-in-out infinite; }
                @keyframes ldBrk {
                    0%, 55%   { opacity: 0; transform: scale(1.5); }
                    72%, 90%  { opacity: 1; transform: scale(1); }
                    100%      { opacity: 0; transform: scale(1.2); }
                }

                .ld-flash { opacity: 0; animation: ldFlash 4.8s ease-out infinite; }
                @keyframes ldFlash {
                    0%, 70%   { opacity: 0; }
                    72%       { opacity: 0.38; }
                    82%, 100% { opacity: 0; }
                }

                /* Ribbon streak, then rests while the photo holds */
                .ld-trace {
                    stroke-dasharray: 0.42 1.6;
                    animation: ldTrace 4.8s cubic-bezier(0.6, 0, 0.3, 1) infinite;
                }
                .ld-trace-echo { animation-delay: 0.2s; stroke-dasharray: 0.3 1.7; }
                @keyframes ldTrace {
                    0%   { stroke-dashoffset: 0.42; }
                    72%  { stroke-dashoffset: -1.02; }
                    100% { stroke-dashoffset: -1.02; }
                }

                .ld-dust { opacity: 0.2; animation-name: ldDust; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
                @keyframes ldDust {
                    0%, 100% { transform: translate(0, 0); opacity: 0.15; }
                    50%      { transform: translate(var(--dx), var(--dy)); opacity: 1; }
                }

                /* Messages fade through, one at a time */
                .ld-msg { opacity: 0; animation: ldMsg 9s ease-in-out infinite; }
                @keyframes ldMsg {
                    0%       { opacity: 0; transform: translateY(6px); filter: blur(4px); }
                    6%, 28%  { opacity: 1; transform: translateY(0);   filter: blur(0); }
                    34%, 100% { opacity: 0; transform: translateY(-6px); filter: blur(4px); }
                }

                .ld-bar { animation: ldBar 1.8s cubic-bezier(0.5, 0, 0.5, 1) infinite; }
                @keyframes ldBar {
                    from { transform: translateX(-100%); }
                    to   { transform: translateX(200%); }
                }

                .ld-grain {
                    opacity: 0.07;
                    mix-blend-mode: overlay;
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
                }

                @media (prefers-reduced-motion: reduce) {
                    *, *::before, *::after { animation: none !important; transition: none !important; }
                    .ld-msg:first-child { opacity: 1; }
                    .ld-trace { stroke-dashoffset: -0.2; }
                }
            `}</style>
        </div>
    );
}
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./christmas-effects.module.css";
import { createSettledSnow } from "./settledSnow";
import SnowPatches from "./SnowPatches";
import ChristmasMusic from "./ChristmasMusic";

const SANTA_ART = "/christmas/santa-flight.webp"; // faces right

const BULBS = 24;
type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number; crystal: boolean };
type Flight = { id: number; left: boolean };

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function sprite(stops: [number, string][]) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const fill = g.createRadialGradient(28, 24, 0, 32, 32, 32);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
    return c;
}

function SnowCanvas() {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = ref.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;

        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const soft = sprite([[0, "rgba(255,255,255,1)"], [0.4, "rgba(240,247,255,.8)"], [1, "rgba(230,240,255,0)"]]);
        let w = 0, h = 0, frame = 0, last = 0, age = 0;
        let flakes: Flake[] = [];
        const snow = createSettledSnow(ctx);

        const makeFlake = (i: number): Flake => {
            const depth = i % 10 < 5 ? 0 : i % 10 < 9 ? 1 : 2; // far, middle, near
            return {
                x: rand(0, w), y: rand(0, h),
                r: [rand(1, 2), rand(2, 3.6), rand(4, 7)][depth],
                speed: [rand(14, 24), rand(28, 45), rand(52, 75)][depth],
                sway: rand(6, 26), phase: rand(0, 6.28),
                alpha: [0.45, 0.72, 0.85][depth],
                crystal: depth === 2 && i % 20 === 9,
            };
        };

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const small = w < 640;
            flakes = Array.from({ length: small ? 55 : 120 }, (_, i) => makeFlake(i));
            snow.resize(w, h);
            draw(0);
        };

        const draw = (dt: number) => {
            ctx.clearRect(0, 0, w, h);
            const still = motion.matches;

            if (!still) {
                snow.draw(dt);
                for (const [i, f] of flakes.entries()) {
                    const from = f.y;
                    f.y += f.speed * dt;
                    f.phase += dt * 0.9;
                    if (f.y > h + 10) { f.y = -10; f.x = rand(0, w); }
                    const x = f.x + Math.sin(f.phase) * f.sway + Math.sin(f.phase * 0.23) * f.r * 6; // slow gusts
                    if (snow.land(x, from, f.y, f.r, i % 10 < 5)) { f.y = -10; f.x = rand(0, w); continue; }
                    ctx.globalAlpha = f.alpha;
                    if (f.crystal) {
                        ctx.strokeStyle = "#f4f9ff";
                        ctx.lineWidth = 0.9;
                        ctx.beginPath();
                        for (let arm = 0; arm < 3; arm++) {
                            const a = f.phase * 0.3 + (arm * Math.PI) / 3;
                            const dx = Math.cos(a) * f.r, dy = Math.sin(a) * f.r;
                            ctx.moveTo(x - dx, f.y - dy);
                            ctx.lineTo(x + dx, f.y + dy);
                        }
                        ctx.stroke();
                    } else {
                        ctx.drawImage(soft, x - f.r, f.y - f.r, f.r * 2, f.r * 2);
                    }
                }
            }

            ctx.globalAlpha = 1;
        };

        const tick = (now: number) => {
            const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
            last = now;
            age += dt;
            draw(dt);
            frame = requestAnimationFrame(tick);
        };

        const start = () => {
            cancelAnimationFrame(frame);
            last = 0;
            if (motion.matches) draw(0);
            else frame = requestAnimationFrame(tick);
        };
        const onResize = () => { resize(); start(); };

        onResize();
        window.addEventListener("resize", onResize);
        motion.addEventListener("change", start);
        return () => {
            cancelAnimationFrame(frame);
            snow.destroy();
            window.removeEventListener("resize", onResize);
            motion.removeEventListener("change", start);
        };
    }, []);

    return <canvas ref={ref} className={styles.snow} aria-hidden="true" />;
}

export default function ChristmasEffects() {
    const [mounted, setMounted] = useState(false);
    const [flight, setFlight] = useState<Flight | null>(null);
    const [open, setOpen] = useState(false);
    const nextLeft = useRef(false);
    const first = useRef(true);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        if (!mounted || flight) return;
        const timer = window.setTimeout(() => {
            first.current = false;
            setFlight({ id: Date.now(), left: nextLeft.current });
            nextLeft.current = !nextLeft.current;
        }, first.current ? 5000 : rand(18000, 30000));
        return () => window.clearTimeout(timer);
    }, [mounted, flight]);

    if (!mounted) return null;

    return createPortal(
        <div className={styles.layer}>
            <SnowCanvas />
            <SnowPatches />
            <ChristmasMusic />

            <div className={styles.lights} aria-hidden="true">
                {Array.from({ length: BULBS }, (_, i) => (
                    <span key={i} className={styles.segment}>
                        <span className={styles.bulb} style={{ animationDelay: `${-(i % 5) * 0.7}s` }} />
                    </span>
                ))}
            </div>

            {flight && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && (
                <div
                    key={flight.id}
                    className={`${styles.flight} ${flight.left ? styles.toLeft : styles.toRight}`}
                    onAnimationEnd={(e) => e.target === e.currentTarget && setFlight(null)}
                    aria-hidden="true"
                >
                    <div className={styles.bob}>
                        <img src={SANTA_ART} alt="" draggable={false} style={{ transform: flight.left ? "scaleX(-1)" : undefined }} />
                    </div>
                </div>
            )}

            <div className={styles.giftArea} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
                <div role="status">
                    {open && <p className={styles.surprise}>Merry Christmas from Picknnovate!</p>}
                </div>
                <button
                    type="button"
                    className={styles.gift}
                    onClick={() => setOpen((v) => !v)}
                    aria-label={open ? "Close Christmas greeting" : "Open Christmas greeting"}
                    aria-expanded={open}
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                        <path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C9 7 7 6 7 4.5S10 2 12 7c2-5 5-4 5-2.500S15 7 12 7z" />
                    </svg>
                </button>
            </div>
        </div>,
        document.body
    );
}
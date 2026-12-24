"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./christmas-effects.module.css";

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* Irregular mound: flat-ish underside, lumpy top, different every time. */
function mound(corner: boolean) {
    let d = "M2 52";
    let x = 2, y = 52;
    const n = 7;
    for (let i = 1; i <= n; i++) {
        const nx = 2 + (196 * i) / n + (i < n ? rand(-8, 8) : 0);
        const lift = corner ? 1 - i / n : Math.sin((Math.PI * i) / n);
        const ny = i < n ? 50 - lift * rand(20, 40) : 54;
        d += ` Q${(x + nx) / 2} ${Math.min(y, ny) - rand(6, 14)} ${nx} ${ny}`;
        x = nx; y = ny;
    }
    return d + " Q170 68 140 60 Q105 70 70 61 Q35 69 2 52Z";
}

function Patch({ corner = false, pine = false }: { corner?: boolean; pine?: boolean }) {
    const [d] = useState(() => mound(corner));
    return (
        <svg data-snow="" className={styles.mound} viewBox="0 0 200 90" aria-hidden="true">
            {pine && (
                <g stroke="#2f6b45" strokeWidth="2.5" strokeLinecap="round">
                    {Array.from({ length: 46 }, (_, i) => (
                        <path key={i} d={`M${8 + i * 4} 55 l${-9 + (i % 3) * 4} ${(i % 2 ? 1 : -1) * (14 + (i % 5) * 3)}`} />
                    ))}
                    <circle cx="92" cy="66" r="6" fill="#b3202a" stroke="none" />
                    <circle cx="105" cy="70" r="5" fill="#d23a3f" stroke="none" />
                </g>
            )}
            <path d={d} fill="url(#pnSnow)" />
            {[30, 76, 128, 168].map((cx) => (
                <circle key={cx} cx={cx} cy={rand(46, 54)} r={rand(2, 4)} fill="#fff" />
            ))}
        </svg>
    );
}

function scatter(x: number, y: number) {
    for (let i = 0; i < 14; i++) {
        const p = document.createElement("span");
        p.className = styles.crumb;
        const size = rand(3, 8);
        Object.assign(p.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
        document.body.appendChild(p);
        const dx = rand(-45, 45);
        p.animate(
            [
                { transform: "translate(0,0)", opacity: 1 },
                { transform: `translate(${dx * 0.6}px,${rand(-28, -6)}px)`, opacity: 1, offset: 0.3 },
                { transform: `translate(${dx}px,${rand(45, 110)}px)`, opacity: 0 },
            ],
            { duration: rand(600, 1100), easing: "ease-in" }
        ).onfinish = () => p.remove();
    }
}

export default function SnowPatches() {
    const [edges, setEdges] = useState<number[]>([]);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const measure = () => {
            const tops = Array.from(document.querySelectorAll<HTMLElement>("main > *, footer"))
                .filter((el) => el.offsetHeight > 160)
                .map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
                .filter((t) => t > 200);
            const next = Array.from(new Set(tops));
            setEdges((prev) => (prev.join() === next.join() ? prev : next));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(document.body);

        /* Listens only; never captures or cancels, so scrolling and buttons behave as before.
           A swipe does not fire "click", so scrolling never disturbs the snow. */
        const poke = (e: MouseEvent) => {
            if ((e.target as Element).closest("a,button,input,select,textarea,label,summary,[role=button]")) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            const hit = Array.from(document.querySelectorAll<SVGElement>("[data-snow]")).find((el) => {
                const r = el.getBoundingClientRect();
                return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8;
            });
            if (!hit) return;
            hit.animate(
                [
                    { transform: "none" },
                    { transform: "translate(-3px,3px) scale(1.06,.72)" },
                    { transform: "translate(3px,6px) scale(.95,.85)" },
                    { transform: "translate(-1px,3px) scale(1.02,.92)" },
                    { transform: "none" },
                ],
                { duration: 1400, easing: "ease-out" }
            );
            scatter(e.clientX, e.clientY);
        };
        document.addEventListener("click", poke, true);
        return () => {
            observer.disconnect();
            document.removeEventListener("click", poke, true);
        };
    }, []);

    return createPortal(
        <>
            <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
                <linearGradient id="pnSnow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" />
                    <stop offset=".6" stopColor="#eef4fc" />
                    <stop offset="1" stopColor="#aebfd8" />
                </linearGradient>
            </svg>
            <div ref={root} className={styles.ledges}>
                {edges.map((top, i) => (
                    <div key={top} className={`${styles.ledge} ${i % 2 ? styles.right : styles.left}`} style={{ top }}>
                        <Patch pine={i % 2 === 0} />
                    </div>
                ))}
            </div>
            <div className={`${styles.pile} ${styles.left}`}><Patch corner /></div>
            <div className={`${styles.pile} ${styles.right} ${styles.mirror}`}><Patch corner /></div>
        </>,
        document.body
    );
}

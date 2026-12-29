"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import s from "./newyear-effects.module.css";

const src = (n: string) => `/newyear/${n}.${n === "2027-hero-cutout" ? "png" : "jpg"}`;
const BURSTS = ["firework-chrysanthemum", "firework-peony", "firework-willow"];

type Sprite = {
  kind: "rocket" | "burst" | "confetti";
  start: number; dur: number; x: number; y: number; size: number; img: string;
};

type Props = { enabled?: boolean; showIntro?: boolean };

export default function NewYearEffects({ enabled = true, showIntro = true }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ launch(): void; celebrate(): void } | null>(null);
  const [reduced, setReduced] = useState(true);
  const [intro, setIntro] = useState(false);
  const [trail, setTrail] = useState(0);

  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled || !showIntro) return;
    setIntro(true);
    const t = window.setTimeout(() => setIntro(false), 6000);
    return () => { window.clearTimeout(t); setIntro(false); };
  }, [enabled, showIntro]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!enabled || reduced || !el || !ctx) return;

    const images: Record<string, HTMLImageElement> = {};
    let sprites: Sprite[] = [];
    let frame = 0, w = 0, h = 0;
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
    };
    const load = (n: string) => {
      if (!images[n]) { images[n] = new Image(); images[n].src = src(n); }
      return images[n];
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      el.width = w * dpr; el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const next: Sprite[] = [];
      for (const p of sprites) {
        const img = load(p.img);
        const t = (now - p.start) / p.dur;
        if (t < 0) { next.push(p); continue; }
        if (t >= 1) {
          if (p.kind === "rocket") {
            const i = Math.floor(Math.random() * BURSTS.length);
            next.push({ ...p, kind: "burst", img: BURSTS[i], start: now, dur: i === 2 ? 2600 : 1900 });
          }
          continue;
        }
        next.push(p);
        if (!img.complete || !img.naturalWidth) continue;
        const ease = 1 - Math.pow(1 - t, 3);
        if (p.kind === "rocket") {
          // crop to the trail; the glowing head sits at (509, 72) in the source
          const rh = p.size, rw = rh * (140 / 708);
          const y = h - (h - p.y) * ease;
          ctx.globalAlpha = Math.min(1, (1 - t) * 3);
          ctx.drawImage(img, 439, 60, 140, 708, p.x - rw / 2, y, rw, rh);
        } else if (p.kind === "burst") {
          const bw = p.size * (0.3 + 0.7 * ease), bh = bw * 0.75;
          ctx.globalAlpha = t < 0.45 ? 1 : (1 - t) / 0.55;
          ctx.drawImage(img, p.x - bw / 2, p.y - bh / 2 + t * t * p.size * 0.12, bw, bh);
        } else {
          const cw = Math.max(w, h * 1.87), ch = cw * 0.75;
          ctx.globalAlpha = Math.sin(Math.PI * t) * 0.8;
          ctx.drawImage(img, (w - cw) / 2, (h - ch) * (1 - t), cw, ch);
        }
      }
      sprites = next;
      ctx.globalAlpha = 1;
      // the loop stops itself when nothing is on screen
      frame = sprites.length ? requestAnimationFrame(draw) : 0;
    };

    const add = (p: Sprite) => {
      sprites.push(p);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const launch = () => {
      const small = w < 768;
      if (document.hidden || sprites.filter(p => p.kind !== "confetti").length >= (small ? 2 : 4)) return;
      add({
        kind: "rocket", img: "firework-rocket", start: performance.now(), dur: 1100,
        x: w * (0.15 + Math.random() * 0.7), y: h * (0.15 + Math.random() * 0.25),
        size: small ? Math.min(w * 0.9, 340) : Math.min(w * 0.38, 560),
      });
    };
    const celebrate = () => {
      if (sprites.some(p => p.kind === "confetti")) return;
      add({ kind: "confetti", img: "gold-confetti", start: performance.now(), dur: 4500, x: 0, y: 0, size: 0 });
      setTrail(n => n + 1);
      for (let i = 0; i < 6; i++) later(launch, i * 550);
    };
    const ambient = () => later(() => { launch(); ambient(); }, 6000 + Math.random() * 4000);

    api.current = { launch, celebrate };
    resize();
    window.addEventListener("resize", resize);
    later(() => { [...BURSTS, "firework-rocket", "gold-confetti"].forEach(load); }, 800);
    later(launch, 2000);
    ambient();

    return () => {
      api.current = null;
      cancelAnimationFrame(frame);
      timers.forEach(window.clearTimeout);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, w, h);
    };
  }, [enabled, reduced]);

  const close = useCallback(() => setIntro(false), []);

  if (!enabled) return null;

  return (
    <>
      <div className={s.particles} aria-hidden="true" />
      {!reduced && <canvas ref={canvas} className={s.canvas} aria-hidden="true" />}
      {!reduced && trail > 0 && (
        <div key={trail} className={s.trail} aria-hidden="true" onAnimationEnd={() => setTrail(0)} />
      )}
      {intro && (
        <div className={s.intro} role="region" aria-label="New Year 2027">
          <img className={s.year} src={src("2027-hero-cutout")} alt="2027" />
          <button type="button" className={s.close} onClick={close} aria-label="Close New Year banner">×</button>
        </div>
      )}
      {!reduced && (
        <div className={s.controls}>
          <button type="button" className={s.button} onClick={() => api.current?.launch()}>Launch firework</button>
          <button type="button" className={`${s.button} ${s.primary}`} onClick={() => api.current?.celebrate()}>Celebrate 2027</button>
        </div>
      )}
    </>
  );
}

// Snow that settles on cards, buttons and the bottom edge. Drawn on the snowfall canvas.
const STEP = 4;
const SNOW = "#FFFAFA";
const GROW = 1.5; // px per second from snow too fine to see; landing flakes add more

type Drift = { h: Float32Array; k: number[]; max: number; x: number; y: number; w: number; r: number };
type Puff = { x: number; y: number; vx: number; vy: number; t: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

// r is the card's corner radius: the cap drapes over it.
const makeDrift = (w: number, max: number, r: number): Drift => {
    const n = Math.ceil(w / STEP) + 1;
    const seed = rand(0, 99);
    return {
        h: new Float32Array(n), max, x: 0, y: 0, w, r,
        // Long, gentle waves only. No per-point noise, so the top stays smooth.
        k: Array.from({ length: n }, (_, i) => 0.9 + 0.07 * Math.sin(i * 0.07 + seed) + 0.03 * Math.sin(i * 0.19 + seed)),
    };
};

export function createSettledSnow(g: CanvasRenderingContext2D) {
    const drifts = new Map<Element, Drift>();
    let W = 0, H = 0, scanned = 0;
    let elements: Element[] = [];
    let puffs: Puff[] = [];
    let active: Drift[] = [];
    let floor = makeDrift(1, 20, 0);

    // Snow only belongs on a real, level card. Add data-snow to force one,
    // or data-no-snow to keep it off an element and everything inside it.
    const looksLikeCard = (el: HTMLElement) => {
        if (el.closest("[data-no-snow]")) return false;
        if (el.hasAttribute("data-snow")) return true;
        // Buttons, small items and full-width bands stay clean.
        if (el.matches("a, button") || el.offsetWidth < 240 || el.offsetHeight < 150 || el.offsetWidth > window.innerWidth * 0.9) return false;
        const c = getComputedStyle(el);
        if (parseFloat(c.borderTopLeftRadius) < 8) return false;
        // Floating artwork and tilted cards: the flat cap would not sit on them.
        for (let up: HTMLElement | null = el; up && up.tagName !== "MAIN"; up = up.parentElement) {
            const u = getComputedStyle(up);
            if (u.position === "absolute" || u.position === "fixed") return false;
            if (u.rotate !== "none" && u.rotate !== "0deg") return false;
            if (u.transform !== "none" && Math.abs(new DOMMatrix(u.transform).b) > 0.005) return false;
        }
        return c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.backgroundImage !== "none" || parseFloat(c.borderTopWidth) > 0;
    };

    // Outermost cards only, and none tucked right under another card.
    const scan = () => {
        const found = new Set(Array.from(document.querySelectorAll<HTMLElement>("main *")).filter(looksLikeCard));
        const outer = [...found].filter((el) => {
            for (let up = el.parentElement; up; up = up.parentElement) if (found.has(up)) return false;
            return true;
        });
        const rects = outer.map((el) => el.getBoundingClientRect());
        elements = outer.filter((el, i) => el.hasAttribute("data-snow") || !rects.some((o, j) => {
            const r = rects[i], gap = r.top - o.bottom;
            return j !== i && gap > -8 && gap < 40 && o.left < r.right && o.right > r.left;
        }));
    };

    const add = (s: Drift, i: number, n: number) => {
        if (i < 0 || i >= s.h.length) return;
        s.h[i] = Math.min(s.max, s.h[i] + n);
    };

    // Sections animate and scroll, so positions are read every frame.
    const measure = () => {
        active = [];
        for (const el of elements) {
            const r = el.getBoundingClientRect();
            if (r.bottom < 0 || r.top < 40 || r.top > H || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            let s = drifts.get(el);
            if (!s || Math.abs(s.w - r.width) > 1) {
                const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2, 24);
                s = makeDrift(r.width, 24, radius);
                drifts.set(el, s);
            }
            s.x = r.left;
            s.y = r.top;
            active.push(s);
        }
        // The bottom drift only shows at the end of the page, so it never covers content mid-scroll.
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) active.push(floor);
    };

    const drift = (s: Drift) => {
        const n = s.h.length;
        const top: [number, number][] = [];
        const bottom: [number, number][] = [];
        for (let i = 0; i < n; i++) {
            const dx = Math.min(i * STEP, s.w);
            // Average the neighbours so landing flakes never leave spikes.
            let sum = 0;
            for (let j = -3; j <= 3; j++) sum += s.h[Math.min(Math.max(i + j, 0), n - 1)];
            // Higher in the middle than at the sides, like a real mound.
            const dome = s === floor ? 1 : 0.65 + 0.35 * Math.sin((Math.PI * dx) / s.w);
            const h = (sum / 7) * s.k[i] * dome;
            const fromEnd = Math.min(dx, s.w - dx);
            const isFloor = s === floor;
            // Quarter-circle taper gives the rounded ends.
            const t = isFloor ? 1 : Math.min(1, fromEnd / 32);
            const round = Math.sqrt(t * (2 - t));
            const inCorner = Math.max(s.r - fromEnd, 0);
            const drop = s.r - Math.sqrt(s.r * s.r - inCorner * inCorner);
            const base = s.y + drop;
            top.push([s.x + dx, base - h * round]);
            bottom.push([s.x + dx, base + (isFloor ? 0 : (3 * round + 0.6 * Math.sin(i * 0.3)) * Math.min(1, h / 4))]);
        }
        g.beginPath();
        g.moveTo(...top[0]);
        // Curve through the midpoints so the surface has no corners.
        for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...top[i], (top[i][0] + top[i + 1][0]) / 2, (top[i][1] + top[i + 1][1]) / 2);
        g.lineTo(...top[n - 1]);
        for (let i = n - 1; i >= 0; i--) g.lineTo(...bottom[i]);
        g.closePath();
        g.fillStyle = SNOW;
        g.fill();
    };

    // Listens only, so clicks and scrolling behave as before.
    const brush = (e: PointerEvent) => {
        for (const s of active)
            for (let i = 0; i < s.h.length; i++) {
                const x = s.x + i * STEP;
                if (s.h[i] > 0.5 && Math.abs(x - e.clientX) < 28 && Math.abs(s.y - s.h[i] / 2 - e.clientY) < 30) {
                    if (Math.random() < 0.35) puffs.push({ x, y: s.y - s.h[i], vx: rand(-60, 60), vy: rand(-110, -20), t: 1 });
                    s.h[i] = 0;
                }
            }
    };

    document.addEventListener("pointermove", brush, { passive: true });

    return {
        resize(width: number, height: number) {
            W = width;
            H = height;
            floor = makeDrift(W, 20, 0);
            floor.y = H;
            active = [];
        },
        draw(dt: number) {
            const now = performance.now();
            if (now - scanned > 1000) { scanned = now; scan(); }
            measure();
            for (const s of active) for (let i = 0; i < s.h.length; i++) add(s, i, GROW * dt);
            for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; p.t -= dt * 1.2; }
            puffs = puffs.filter((p) => p.t > 0);
            active.forEach((s) => { if (s.h.some((v) => v > 0.5)) drift(s); });
            g.fillStyle = SNOW;
            for (const p of puffs) {
                g.globalAlpha = Math.max(p.t, 0);
                g.beginPath();
                g.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
        },
        // True when a falling flake lands, so the caller can restart it from the top.
        land(x: number, from: number, to: number, r: number, cards: boolean) {
            for (const s of active) {
                const i = Math.round((x - s.x) / STEP);
                if (i < 0 || i >= s.h.length || (!cards && s !== floor)) continue;
                const top = s.y - s.h[i];
                if (from <= top && to >= top) {
                    for (let k = -6; k <= 6; k++) add(s, i + k, Math.min(r, 4) * 2 * (1 - Math.abs(k) / 7));
                    return true;
                }
            }
            return false;
        },
        destroy() {
            document.removeEventListener("pointermove", brush);
        },
    };
}
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import gsap from "gsap";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { PageFlip } from "page-flip";

import {
  DEFAULT_LAYOUT,
  FONTS_HREF,
  TEXT_FONTS,
  cropStyle,
  layerStyle,
  normalizeLayout,
  textLayerStyle,
  type SpreadLayout,
} from "@/lib/album-layout";
import {
  backdropBase,
  backgroundIsLight,
  DEFAULT_INTRO,
  type AlbumIntro,
  type ViewerBackground,
} from "@/lib/album-look";

export type ViewerSpread = { url: string } & Partial<SpreadLayout>;

interface AlbumViewerProps {
  spreads: (string | ViewerSpread)[]; // one image per spread, with its crop and text
  coverUrl: string;
  coverLayout?: Partial<SpreadLayout>; // crop and text on the cover
  sheetWidth: number; // full spread, e.g. 36
  sheetHeight: number; // e.g. 12
  musicUrl?: string; // background music, started by the viewer's first touch
  title?: string; // the album name, shown in the intro and under the cover
  studioName?: string; // small line above the title in the intro
  subtitle?: string; // line under the title in the intro
  background?: ViewerBackground; // what is drawn behind the book
  intro?: boolean; // play the cinematic opening (off by default)
  introStyle?: AlbumIntro; // the admin's words, font and colours for it
  backCoverUrl?: string; // omitted = the back cover repeats the front
  backCoverLayout?: Partial<SpreadLayout>;
}

const LOAD_AHEAD = 4;
const AUTOPLAY_MS = 4500;
const MUSIC_VOLUME = 0.85;
const GOLD = "#d9b26f";
const BOKEH = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 53 + 7) % 100,
  size: 3 + ((i * 7) % 9),
}));

const MUSIC_OFF_KEY = "album-music-off";
const musicWanted = () => {
  try {
    return window.localStorage.getItem(MUSIC_OFF_KEY) !== "1";
  } catch {
    return true;
  }
};
const rememberMusic = (on: boolean) => {
  try {
    if (on) window.localStorage.removeItem(MUSIC_OFF_KEY);
    else window.localStorage.setItem(MUSIC_OFF_KEY, "1");
  } catch {
    // private mode: the choice is simply not remembered
  }
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The layer behind the book: the soft glow of the current page, a colour, a
// gradient, or a blurred photo. All of them end in a vignette.
function Backdrop({
  background,
  glowUrl,
}: {
  background: ViewerBackground;
  glowUrl: string;
}) {
  const light = backgroundIsLight(background);

  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20" style={backdropBase(background)} />

      {background.mode === "glow" && (
        <AnimatePresence>
          <motion.div
            key={glowUrl}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="pointer-events-none absolute inset-[-10%] -z-10 bg-cover bg-center blur-[70px] saturate-150"
            style={{ backgroundImage: `url(${JSON.stringify(glowUrl)})` }}
          />
        </AnimatePresence>
      )}

      {background.mode === "image" && background.url && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute -z-10 bg-cover bg-center"
            style={{
              inset: -background.blur * 2,
              backgroundImage: `url(${JSON.stringify(background.url)})`,
              filter: `blur(${background.blur}px) saturate(1.2)`,
            }}
          />
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-black/35" />
        </>
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: light
            ? "radial-gradient(ellipse at center, transparent 40%, rgba(80,60,40,0.22) 100%)"
            : "radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.85) 100%)",
        }}
      />
    </>
  );
}

// The opening sequence. GSAP drives the timeline (it needs to be frame-exact
// and sequenced); motion handles the interface that appears afterwards.
function IntroOverlay({
  title,
  studioName,
  subtitle,
  style,
  onSkip,
}: {
  title: string;
  studioName?: string;
  subtitle: string;
  style: AlbumIntro;
  onSkip: () => void;
}) {
  const GOLD = style.accent;
  const stack = (TEXT_FONTS.find((f) => f.id === style.font) ?? TEXT_FONTS[1]).stack;

  return (
    <div
      data-intro-root
      className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
      style={{ background: `radial-gradient(ellipse at center, ${style.bg} 0%, ${style.bg2} 75%)` }}
    >
      {BOKEH.map((dot, i) => (
        <span
          key={i}
          data-bokeh
          aria-hidden
          className="absolute rounded-full opacity-0"
          style={{
            left: `${dot.left}%`,
            top: `${dot.top}%`,
            width: dot.size,
            height: dot.size,
            background: GOLD,
            boxShadow: `0 0 ${dot.size * 4}px ${GOLD}`,
          }}
        />
      ))}

      <div data-titlewrap className="relative px-6 text-center">
        {studioName && (
          <p
            data-studio
            className="mb-5 text-[11px] uppercase tracking-[0.5em] opacity-0 sm:text-xs"
            style={{ color: GOLD }}
          >
            {studioName}
          </p>
        )}
        <div
          data-line
          aria-hidden
          className="mx-auto mb-6 h-px w-40 origin-left sm:w-64"
          style={{ background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }}
        />
        <h2
          aria-label={title}
          className="flex flex-wrap justify-center text-4xl font-semibold sm:text-7xl"
          style={{ fontFamily: stack, color: style.titleColor, perspective: 800 }}
        >
          {Array.from(title).map((char, i) => (
            <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.12em]">
              <span data-char className="inline-block opacity-0">
                {char === " " ? "\u00A0" : char}
              </span>
            </span>
          ))}
        </h2>
        <p
          data-sub
          className="mt-6 text-xs uppercase tracking-[0.4em] opacity-0 sm:text-sm"
          style={{ color: style.titleColor }}
        >
          {subtitle}
        </p>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="absolute bottom-5 right-5 rounded-full border border-white/15 bg-black/40 px-4 py-2 text-xs text-white/70 backdrop-blur transition hover:bg-white/10 hover:text-white"
      >
        Skip intro
      </button>
    </div>
  );
}

export default function AlbumViewer({
  spreads,
  coverUrl,
  coverLayout,
  sheetWidth,
  sheetHeight,
  musicUrl,
  title,
  studioName,
  subtitle = "A digital album",
  background = { mode: "glow", color: "#0b0b0d", color2: "#1c1c22", blur: 40 },
  intro = false,
  introStyle = DEFAULT_INTRO,
  backCoverUrl,
  backCoverLayout,
}: AlbumViewerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const bookWrapRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null); // slides the closed book to the middle
  const placed = useRef(false);
  const bookRef = useRef<PageFlip | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const musicTouched = useRef(false);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const reduceMotion = useReducedMotion();
  const [curtain, setCurtain] = useState(true); // the black bars that open at the start
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [slideshow, setSlideshow] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [introRunning, setIntroRunning] = useState(intro);
  const [introRun, setIntroRun] = useState(0); // bumps to replay
  // If the page-flip book cannot start, a plain page-by-page view takes over
  // so the album is never blank
  const [flipFailed, setFlipFailed] = useState(false);
  const [landscape, setLandscape] = useState(false); // two pages side by side
  const [fbIndex, setFbIndex] = useState(0); // 0 cover, 1..n spreads, n + 1 back cover

  const totalPages = spreads.length * 2 + 2; // two covers + two halves each
  const light = backgroundIsLight(background);
  const heading = title || "Our Album";

  // Plain image links (the sample preview) get the default crop
  const items = useMemo(
    () =>
      spreads.map((spread) =>
        typeof spread === "string"
          ? { url: spread, layout: DEFAULT_LAYOUT }
          : { url: spread.url, layout: normalizeLayout(spread) },
      ),
    [spreads],
  );

  const coverKey = JSON.stringify(coverLayout ?? null);
  const cover = useMemo(
    () => normalizeLayout(coverLayout ?? DEFAULT_LAYOUT),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coverKey],
  );

  // The back cover: its own photo when the admin chose one, else the front
  const backKey = JSON.stringify(backCoverLayout ?? null);
  const back = useMemo(
    () =>
      backCoverUrl
        ? { url: backCoverUrl, layout: normalizeLayout(backCoverLayout ?? DEFAULT_LAYOUT) }
        : { url: coverUrl, layout: { ...cover, texts: [] } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backCoverUrl, backKey, coverUrl, cover],
  );

  // Plain-view fallback (used only if page-flip fails to start)
  const fbLast = items.length + 1;
  const fbSingle = fbIndex <= 0 || fbIndex >= fbLast;
  const fbItem =
    fbIndex <= 0
      ? { url: coverUrl, layout: cover }
      : fbIndex >= fbLast
        ? back
        : items[fbIndex - 1];
  const fbPage = fbIndex <= 0 ? 0 : fbIndex >= fbLast ? totalPages - 1 : fbIndex * 2 - 1;

  useEffect(() => {
    if (flipFailed) setPage(fbPage);
  }, [flipFailed, fbPage]);

  // The book is rebuilt only when what it shows really changes. A parent that
  // passes new array objects on every render must not tear the book down.
  const signature = JSON.stringify([items, coverUrl, cover, back, sheetWidth, sheetHeight]);
  const latest = useRef({ items, cover, coverUrl, back, sheetWidth, sheetHeight });
  useEffect(() => {
    latest.current = { items, cover, coverUrl, back, sheetWidth, sheetHeight };
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const { items, cover, coverUrl, back, sheetWidth, sheetHeight } = latest.current;
    let cancelled = false;
    let book: PageFlip | null = null;

    // page-flip moves and removes DOM nodes, so React must not manage them
    const root = document.createElement("div");
    host.appendChild(root);

    const images: { element: HTMLElement; url: string }[] = [];

    const addPage = (
      url: string,
      side: "left" | "right" | "cover",
      layout: SpreadLayout,
      folio?: number,
    ) => {
      const element = document.createElement("div");
      element.dataset.density = side === "cover" ? "hard" : "soft";

      // page-flip overwrites the page's style, so the image goes on a child.
      // It is a size container so text can be sized relative to its height.
      const frame = document.createElement("div");
      frame.style.cssText =
        "position:relative;width:100%;height:100%;overflow:hidden;background-color:#27272a;container-type:size;";

      // The layer is the whole spread, and each page shows its own half, so
      // the crop chosen in the editor lines up across the fold
      const span = side === "cover" ? 100 : 200;
      const offset = side === "right" ? "-100%" : "0";

      const layer = document.createElement("div");
      layer.style.cssText = `position:absolute;top:0;bottom:0;width:${span}%;left:${offset};`;
      Object.assign(layer.style, cropStyle(layout));
      frame.appendChild(layer);

      if (layout.texts.length > 0) {
        const overlay = document.createElement("div");
        overlay.style.cssText = `position:absolute;top:0;bottom:0;width:${span}%;left:${offset};pointer-events:none;`;
        for (const text of layout.texts) {
          const node = document.createElement("div");
          Object.assign(node.style, textLayerStyle(text));
          node.textContent = text.text;
          overlay.appendChild(node);
        }
        frame.appendChild(overlay);
      }

      // The page number, printed in the corner like a real album
      if (folio) {
        const mark = document.createElement("span");
        mark.textContent = String(folio).padStart(2, "0");
        mark.style.cssText = `position:absolute;bottom:3cqh;${side === "right" ? "right" : "left"}:4cqw;z-index:2;pointer-events:none;font:italic 700 clamp(11px,4.2cqh,20px)/1 "Cormorant Garamond",Georgia,serif;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.75);`;
        frame.appendChild(mark);
      }

      element.appendChild(frame);
      root.appendChild(element);
      images.push({ element: layer, url });
    };

    addPage(coverUrl, "cover", cover);
    items.forEach(({ url, layout }, i) => {
      addPage(url, "left", layout, i * 2 + 1);
      addPage(url, "right", layout, i * 2 + 2);
    });
    addPage(back.url, "cover", back.layout);

    const loadNear = (current: number) => {
      images.forEach(({ element, url }, index) => {
        if (Math.abs(index - current) <= LOAD_AHEAD) {
          element.style.backgroundImage = `url(${JSON.stringify(url)})`;
        }
      });
    };

    loadNear(0);
    setPage(0);
    setFbIndex(0);
    setFlipFailed(false);

    import("page-flip")
      .then(({ PageFlip }) => {
      if (cancelled) return;

      try {
      const ratio = sheetWidth / 2 / sheetHeight; // one page

      book = new PageFlip(root, {
        width: 600,
        height: Math.round(600 / ratio),
        size: "stretch" as never,
        minWidth: 200,
        maxWidth: 1600,
        minHeight: Math.round(200 / ratio),
        maxHeight: 1600,
        showCover: true,
        usePortrait: true,
        flippingTime: 1100,
        maxShadowOpacity: 0.4,
        mobileScrollSupport: true,
      });

      book.loadFromHTML(Array.from(root.children) as HTMLElement[]);
      book.on("flip", (event) => {
        const current = event.data as number;
        loadNear(current);
        setPage(current);
      });
      bookRef.current = book;

      const flip = book;
      const sync = () => setLandscape(String(flip.getOrientation()) === "landscape");
      sync();
      flip.on("changeOrientation", sync);

      // The closed book rises into view
      const wrap = bookWrapRef.current;
      if (wrap && !intro && !prefersReducedMotion()) {
        gsap.fromTo(
          wrap,
          { autoAlpha: 0, y: 48, scale: 0.94, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.4, ease: "power3.out", clearProps: "transform,filter,opacity,visibility" },
        );
      }
      } catch {
        try {
          book?.destroy();
        } catch {
          // nothing left to clean up
        }
        root.remove();
        book = null;
        setFlipFailed(true);
      }
      })
      .catch(() => {
        if (cancelled) return;
        root.remove();
        setFlipFailed(true);
      });

    return () => {
      cancelled = true;
      bookRef.current = null;
      if (book) book.destroy();
      else root.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // ---- Cinematic intro ----------------------------------------------------
  useEffect(() => {
    if (!introRunning) return;

    const stage = stageRef.current;
    const bookWrap = bookWrapRef.current;
    if (!stage || !bookWrap) return;

    if (prefersReducedMotion()) {
      setIntroRunning(false);
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(bookWrap, {
        autoAlpha: 0,
        scale: 0.76,
        y: 100,
        rotateX: 22,
        filter: "blur(14px)",
        transformPerspective: 1400,
        transformOrigin: "50% 85%",
      });
      gsap.set("[data-line]", { scaleX: 0 });

      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          gsap.set(bookWrap, { clearProps: "transform,filter,opacity,visibility" });
          setIntroRunning(false);
        },
      });
      timeline.current = tl;

      // Only animate what is on screen: the studio line, for one, exists only
      // when a studio name is given
      const has = (selector: string) => stage.querySelector(selector) !== null;
      const fromTo = (
        selector: string,
        from: gsap.TweenVars,
        to: gsap.TweenVars,
        at?: gsap.Position,
      ) => {
        if (has(selector)) tl.fromTo(selector, from, to, at);
      };

      fromTo(
        "[data-bokeh]",
        { autoAlpha: 0, y: 40 },
        {
          autoAlpha: () => gsap.utils.random(0.2, 0.75),
          y: -50,
          duration: 3,
          stagger: { amount: 1.6, from: "random" },
          ease: "sine.out",
        },
        0,
      );
      fromTo(
        "[data-studio]",
        { autoAlpha: 0, y: 18, filter: "blur(8px)" },
        { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 1 },
        0.3,
      );
      if (has("[data-line]")) {
        tl.to("[data-line]", { scaleX: 1, duration: 1.3, ease: "expo.inOut" }, 0.6);
      }
      fromTo(
        "[data-char]",
        { autoAlpha: 0, yPercent: 115, rotateX: -85, filter: "blur(10px)" },
        {
          autoAlpha: 1,
          yPercent: 0,
          rotateX: 0,
          filter: "blur(0px)",
          duration: 1.25,
          stagger: 0.055,
          ease: "expo.out",
        },
        0.95,
      );
      fromTo(
        "[data-sub]",
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.9 },
        "-=0.55",
      );

      // Hold on the title for a moment, then the book takes over
      tl.addLabel("out", "+=0.8");
      if (has("[data-titlewrap]")) {
        tl.to(
          "[data-titlewrap]",
          {
            scale: 1.14,
            autoAlpha: 0,
            filter: "blur(14px)",
            duration: 1.1,
            ease: "power2.in",
          },
          "out",
        );
      }
      tl.to(
        bookWrap,
        {
          autoAlpha: 1,
          scale: 1,
          y: 0,
          rotateX: 0,
          filter: "blur(0px)",
          duration: 2,
          ease: "expo.out",
        },
        "out+=0.4",
      );
      fromTo(
        "[data-shine]",
        { xPercent: -160, autoAlpha: 1 },
        { xPercent: 160, duration: 1.5, ease: "power2.inOut" },
        "out+=1.1",
      );
      if (has("[data-intro-root]")) {
        tl.to("[data-intro-root]", { autoAlpha: 0, duration: 0.9, ease: "power1.inOut" }, "out+=0.5");
      }
    }, stage);

    return () => {
      timeline.current = null;
      ctx.revert();
      // revert() can put back an old inline "visibility: hidden". The book
      // must never stay hidden once the intro is over.
      bookWrap.style.removeProperty("visibility");
      bookWrap.style.removeProperty("opacity");
    };
  }, [introRunning, introRun]);

  useEffect(() => {
    if (prefersReducedMotion()) setCurtain(false);
  }, []);

  const skipIntro = () => {
    const tl = timeline.current;
    if (tl) tl.progress(1);
    else setIntroRunning(false);
  };

  const replayIntro = () => {
    bookRef.current?.turnToPage(0);
    setFbIndex(0);
    setSlideshow(false);
    setIntroRun((n) => n + 1);
    setIntroRunning(true);
  };

  // The closed book follows the pointer a little, like a prop under a light
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const tiltX = useSpring(useTransform(my, [-0.5, 0.5], [4, -4]), { stiffness: 110, damping: 16 });
  const tiltY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 110, damping: 16 });

  const onStageMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (page !== 0 || introRunning) return;
    const rect = event.currentTarget.getBoundingClientRect();
    mx.set((event.clientX - rect.left) / rect.width - 0.5);
    my.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  useEffect(() => {
    if (page !== 0) {
      mx.set(0);
      my.set(0);
    }
  }, [page, mx, my]);

  // A closed book sits in the middle of the stage. page-flip draws the front
  // cover on the right half and the back cover on the left half, so slide the
  // book over while it opens or closes. It follows the page turn (1.1s).
  useEffect(() => {
    const el = centerRef.current;
    if (!el) return;

    const closed = landscape && (page === 0 || page >= totalPages - 1);
    const snap = !placed.current || prefersReducedMotion();
    if (bookRef.current) placed.current = true;

    gsap.to(el, {
      xPercent: closed ? (page === 0 ? -25 : 25) : 0,
      scale: closed ? 0.94 : 1,
      duration: snap ? 0 : 1.1,
      ease: "power3.inOut",
      overwrite: "auto",
    });
  }, [page, landscape, totalPages]);

  // ---- Music, turning, slideshow -------------------------------------------
  // Browsers only allow sound after a tap, click or key press, so the music
  // starts on the first one. After that, the button decides.
  const startMusic = () => {
    const audio = audioRef.current;
    if (!audio || musicTouched.current) return;

    // the visitor turned it off before: leave it off
    if (!musicWanted()) {
      musicTouched.current = true;
      return;
    }

    musicTouched.current = true;
    audio.volume = 0;
    audio
      .play()
      .then(() => gsap.to(audio, { volume: MUSIC_VOLUME, duration: 2.5, ease: "power1.out" }))
      .catch(() => {
        audio.volume = MUSIC_VOLUME;
        musicTouched.current = false; // blocked: try again on the next touch
      });
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;

    musicTouched.current = true;
    gsap.killTweensOf(audio);

    if (audio.paused) {
      rememberMusic(true);
      audio.volume = 0;
      audio
        .play()
        .then(() => gsap.to(audio, { volume: MUSIC_VOLUME, duration: 0.8, ease: "power1.out" }))
        .catch(() => {});
    } else {
      rememberMusic(false);
      setPlaying(false);
      gsap.to(audio, { volume: 0, duration: 0.6, ease: "power1.in", onComplete: () => audio.pause() });
    }
  };

  const turn = useCallback((direction: "next" | "previous") => {
    if (flipFailed) {
      startMusic();
      setFbIndex((i) => Math.min(fbLast, Math.max(0, i + (direction === "next" ? 1 : -1))));
      return;
    }

    const book = bookRef.current;
    if (!book) return;
    startMusic();

    if (direction === "next") {
      if (prefersReducedMotion()) book.turnToNextPage();
      else book.flipNext();
    } else if (prefersReducedMotion()) book.turnToPrevPage();
    else book.flipPrev();
  }, [flipFailed, fbLast]);

  // Slideshow: turn a page every few seconds and stop on the back cover
  const running = slideshow && page < totalPages - 1;

  useEffect(() => {
    if (!running || introRunning) return;

    const timer = window.setTimeout(
      () => turn("next"),
      page === 0 ? 1200 : AUTOPLAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [running, page, introRunning, turn]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen?.().catch(() => {});
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (introRunning) return;
      if (event.key === "ArrowRight") turn("next");
      if (event.key === "ArrowLeft") turn("previous");
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turn, introRunning]);

  // The glow behind the book follows the page being read
  const lastSpread = spreads.length - 1;
  const glowUrl =
    items[Math.min(lastSpread, Math.max(0, Math.ceil(page / 2) - 1))]?.url ??
    coverUrl;

  // Page numbers match the small numbers printed on the pages
  const pad = (n: number) => String(n).padStart(2, "0");
  const twoUp = flipFailed ? !fbSingle : landscape;
  const spreadNo = Math.ceil(page / 2);
  const readout =
    page === 0
      ? "Cover"
      : page >= totalPages - 1
        ? "Back cover"
        : twoUp
          ? `${pad(spreadNo * 2 - 1)} – ${pad(spreadNo * 2)}`
          : pad(page);

  const ink = light ? "text-black/70" : "text-white/70";
  const button = `inline-flex h-10 w-10 items-center justify-center rounded-full transition disabled:opacity-30 ${
    light ? "text-black hover:bg-black/10" : "text-white hover:bg-white/15"
  }`;

  return (
    <div
      ref={stageRef}
      onPointerDown={(e) => {
        // the music button decides for itself, or its first press would pause it
        if (!(e.target as HTMLElement).closest("[data-music]")) startMusic();
      }}
      onClick={(e) => {
        // iPhones only allow sound after the tap finishes
        if (!(e.target as HTMLElement).closest("[data-music]")) startMusic();
      }}
      onPointerMove={onStageMove}
      className="relative isolate w-full overflow-hidden rounded-3xl bg-black px-3 pb-6 pt-14 sm:px-8 sm:pt-16 [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:rounded-none"
    >
      <link rel="stylesheet" href={FONTS_HREF} precedence="default" />

      <Backdrop background={background} glowUrl={glowUrl} />

      {/* Header line: who made it, where you are */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={introRunning ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.2 }}
        className={`absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 py-4 text-[11px] uppercase tracking-[0.3em] sm:px-8 ${ink}`}
      >
        <span className="min-w-0 truncate">{studioName ?? heading}</span>
        {musicUrl && (
          <>
            <button
              type="button"
              data-music
              onClick={toggleMusic}
              aria-pressed={playing}
              aria-label={playing ? "Turn music off" : "Turn music on"}
              className={`inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full border px-4 text-xs font-medium normal-case tracking-normal backdrop-blur transition ${
                light
                  ? "border-black/25 bg-white/50 text-black hover:bg-white/70"
                  : "border-[#d9b26f]/50 bg-black/40 text-white hover:bg-black/60"
              }`}
            >
              {playing ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
              <span aria-hidden className="flex h-3.5 items-end gap-[2px]">
                {[0, 1, 2, 3].map((i) => (
                  <motion.i
                    key={i}
                    initial={false}
                    animate={{ height: playing && !reduceMotion ? [4, 13, 7, 14, 5] : 4 }}
                    transition={
                      playing && !reduceMotion
                        ? { duration: 1.1 + i * 0.15, repeat: Infinity, ease: "easeInOut" }
                        : { duration: 0.2 }
                    }
                    className={`block w-[2px] rounded-sm ${light ? "bg-[#8a6a2b]" : "bg-[#d9b26f]"}`}
                  />
                ))}
              </span>
              <span>{playing ? "Music on" : "Music off"}</span>
            </button>
            <audio
              ref={audioRef}
              src={musicUrl}
              loop
              preload="auto"
              onError={() => setPlaying(false)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          </>
        )}
      </motion.div>

      {/* Cinema bars: they open to reveal the book */}
      {curtain && (
        <motion.div
          aria-hidden
          initial={{ scaleY: 1 }}
          animate={{ scaleY: 0 }}
          transition={{ duration: 1.5, delay: 0.4, ease: [0.76, 0, 0.24, 1] }}
          onAnimationComplete={() => setCurtain(false)}
          style={{ transformOrigin: "top" }}
          className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[16%] bg-black"
        />
      )}
      {curtain && (
        <motion.div
          aria-hidden
          initial={{ scaleY: 1 }}
          animate={{ scaleY: 0 }}
          transition={{ duration: 1.5, delay: 0.4, ease: [0.76, 0, 0.24, 1] }}
          style={{ transformOrigin: "bottom" }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[16%] bg-black"
        />
      )}

      {/* Width is capped so the whole spread also fits the screen height */}
      <div
        ref={bookWrapRef}
        className={`relative mx-auto w-full ${intro && introRunning && introRun === 0 ? "invisible" : ""}`}
        style={{
          maxWidth: `max(400px, calc((100dvh - 13rem) * ${sheetWidth / sheetHeight}))`,
        }}
      >
        <motion.div style={{ rotateX: tiltX, rotateY: tiltY, transformPerspective: 1400 }}>
          {/* page-flip needs a box with a real width AND height, so the host
              gets the shape of the open spread instead of collapsing to 0 */}
          <div ref={centerRef}>
          <div
            ref={hostRef}
            className="relative w-full drop-shadow-[0_35px_60px_rgba(0,0,0,0.75)]"
            style={{
              aspectRatio: `${sheetWidth} / ${sheetHeight}`,
              display: flipFailed ? "none" : undefined,
            }}
          />

          {flipFailed && fbItem && (
            <div
              className="relative mx-auto overflow-hidden rounded-sm bg-zinc-800 shadow-2xl"
              style={{
                width: fbSingle ? "50%" : "100%",
                aspectRatio: fbSingle ? `${sheetWidth / 2} / ${sheetHeight}` : `${sheetWidth} / ${sheetHeight}`,
                containerType: "size",
              }}
            >
              <div aria-hidden className="absolute inset-0" style={layerStyle(fbItem.url, fbItem.layout)} />
              {fbItem.layout.texts.length > 0 && (
                <div aria-hidden className="pointer-events-none absolute inset-0">
                  {fbItem.layout.texts.map((t) => (
                    <div key={t.id} style={textLayerStyle(t)}>
                      {t.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>

          {/* Light sweep across the closed book at the end of the intro */}
          {intro && (
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                data-shine
                className="absolute inset-y-[-20%] left-1/3 w-1/5 -skew-x-[20deg] bg-gradient-to-r from-transparent via-white/35 to-transparent opacity-0 mix-blend-screen"
              />
            </div>
          )}
        </motion.div>

        {/* Floor reflection of light under the book */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-[8%] -bottom-6 h-8 rounded-[50%] blur-2xl ${
            light ? "bg-black/15" : "bg-white/10"
          }`}
        />

        <AnimatePresence>
          {page === 0 && !introRunning && (
            <motion.button
              type="button"
              onClick={() => turn("next")}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: [0.55, 1, 0.55], y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{
                opacity: { duration: 2.4, repeat: Infinity, ease: "easeInOut" },
                y: { duration: 0.6 },
              }}
              className={`absolute -bottom-16 left-1/2 -translate-x-1/2 rounded-full border px-6 py-2.5 text-xs uppercase tracking-[0.3em] backdrop-blur ${
                light ? "border-black/20 text-black hover:bg-black/5" : "border-white/25 text-white hover:bg-white/10"
              }`}
            >
              Open album
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={introRunning ? { opacity: 0, y: 24 } : { opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 18, delay: 0.35 }}
        className="relative"
      >
        <div
          className={`mx-auto mt-20 flex w-fit max-w-full flex-wrap items-center justify-center gap-1 rounded-full border p-1.5 backdrop-blur-xl ${
            light ? "border-black/10 bg-white/50" : "border-white/10 bg-black/40"
          }`}
        >
          <button
            type="button"
            className={button}
            disabled={page === 0}
            onClick={() => turn("previous")}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>

          <div aria-live="polite" className={`min-w-[6.5rem] px-1 sm:min-w-[8.5rem] sm:px-2 text-center leading-none ${light ? "text-black" : "text-white"}`}>
            <div className="text-2xl font-bold tracking-wide" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}>
              {readout}
            </div>
            <div className={`mt-1.5 text-[10px] uppercase tracking-[0.28em] ${light ? "text-[#8a6a2b]" : "text-[#d9b26f]"}`}>
              of {spreads.length * 2} pages
            </div>
          </div>

          <button
            type="button"
            className={button}
            disabled={page >= totalPages - 1}
            onClick={() => turn("next")}
            aria-label="Next page"
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>

          <span aria-hidden className={`mx-1 h-5 w-px ${light ? "bg-black/15" : "bg-white/15"}`} />

          <button
            type="button"
            className={button}
            onClick={() => {
              startMusic();
              setSlideshow(!running);
            }}
            aria-pressed={running}
            aria-label={running ? "Pause slideshow" : "Play slideshow"}
          >
            {running ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          </button>

          {intro && (
            <button type="button" className={button} onClick={replayIntro} aria-label="Replay intro">
              <Clapperboard className="h-4 w-4" aria-hidden />
            </button>
          )}

          <button
            type="button"
            className={button}
            onClick={toggleFullscreen}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </motion.div>

      {intro && introRunning && (
        <IntroOverlay
          key={introRun}
          title={introStyle.title || heading}
          studioName={studioName}
          subtitle={introStyle.subtitle || subtitle}
          style={introStyle}
          onSkip={skipIntro}
        />
      )}
    </div>
  );
}
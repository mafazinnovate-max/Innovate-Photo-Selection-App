"use client";

import { useEffect, useRef, useState } from "react";
import { Archivo_Black } from "next/font/google";
import { startIntro } from "./engine";
import { introMarkup } from "./markup";
import "./intro.css";

const digits = Archivo_Black({ subsets: ["latin"], weight: "400" });
// Plays once per full page load, not again when navigating back to the home page.
let played = false;

export default function NewYearIntro() {
    const root = useRef<HTMLDivElement>(null);
    // Open from the server render, so the page never shows before the intro.
    const [open, setOpen] = useState(() => !played);

    useEffect(() => {
        const el = root.current;
        if (!open || !el) return;

        const close = () => {
            played = true;
            setOpen(false);
        };

        el.innerHTML = introMarkup.replace(/'Archivo Black'/g, digits.style.fontFamily.replace(/"/g, "'"));
        const stop = startIntro(el, close);

        const skip = el.querySelector<HTMLButtonElement>("#x");
        skip?.addEventListener("click", close);
        skip?.focus();
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
        window.addEventListener("keydown", onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            stop();
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = overflow;
        };
    }, [open]);

    if (!open) return null;
    return (
        <>
            <noscript>
                <style>{".nyi { display: none; }"}</style>
            </noscript>
            <div ref={root} className="nyi" role="dialog" aria-modal="true" aria-label="Happy New Year 2027" />
        </>
    );
}

"use client";
import { useEffect, useState } from "react";
import styles from "./christmas-effects.module.css";

const SRC = "/christmas/jingle-bells.mp3";
const KEY = "pn-christmas-music";
let audio: HTMLAudioElement | null = null; // one player, survives remounts

const muted = () => { try { return localStorage.getItem(KEY) === "off"; } catch { return false; } };
const remember = (v: string) => { try { localStorage.setItem(KEY, v); } catch { } };

export default function ChristmasMusic() {
    const [playing, setPlaying] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!audio) {
            audio = new Audio(SRC);
            audio.loop = true;
            audio.volume = 0.18;
        }
        const a = audio;
        const sync = () => setPlaying(!a.paused);
        const error = () => setFailed(true);
        const stopWaiting = () => {
            document.removeEventListener("click", first);
            document.removeEventListener("keydown", first);
        };
        function first(e: Event) {
            if ((e.target as Element).closest?.("[data-music]")) return stopWaiting();
            stopWaiting();
            if (!muted()) a.play().catch(() => { });
        }
        a.addEventListener("play", sync);
        a.addEventListener("pause", sync);
        a.addEventListener("error", error);
        sync();
        if (a.error) error();
        if (!muted()) {
            a.play().catch(() => {
                document.addEventListener("click", first);
                document.addEventListener("keydown", first);
            });
        }
        return () => {
            stopWaiting();
            a.pause();
            a.removeEventListener("play", sync);
            a.removeEventListener("pause", sync);
            a.removeEventListener("error", error);
        };
    }, []);

    if (failed) return null;

    const toggle = () => {
        if (!audio) return;
        if (audio.paused) { remember("on"); audio.play().catch(() => setPlaying(false)); }
        else { remember("off"); audio.pause(); }
    };

    return (
        <button type="button" data-music="" className={styles.music} onClick={toggle}
            aria-pressed={playing} aria-label={playing ? "Pause Christmas music" : "Play Christmas music"}>
            <span aria-hidden="true">{playing ? "❚❚" : "♫"}</span>
            {!playing && <span className={styles.hint}>Play music</span>}
        </button>
    );
}

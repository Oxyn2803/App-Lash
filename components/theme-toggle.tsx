"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun, Monitor } from "lucide-react";

type Theme = "claro" | "escuro" | "sistema";

const KEY = "duda-theme";
const EVENT = "duda-theme-change";

function currentTheme(): Theme {
  return (localStorage.getItem(KEY) || "claro") as Theme;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(EVENT, onChange); };
}

export function applyTheme(t: Theme) {
  const dark = t === "escuro" || (t === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  localStorage.setItem(KEY, t);
  window.dispatchEvent(new Event(EVENT));
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "claro" as Theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { if (currentTheme() === "sistema") applyTheme("sistema"); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const cycle = () => {
    const next: Theme = theme === "claro" ? "escuro" : theme === "escuro" ? "sistema" : "claro";
    applyTheme(next);
  };
  const Icon = theme === "claro" ? Sun : theme === "escuro" ? Moon : Monitor;
  return (
    <button type="button" onClick={cycle} className="btn btn-ghost btn-icon" aria-label={`Tema: ${theme}. Alternar tema`} title={`Tema: ${theme}`}>
      <Icon size={18} />
    </button>
  );
}

import { useState } from "react";
import { header } from "../content";

const KEY = "pramaan-theme";

/** Light (Sahay) by default; dark only when the visitor presses this. The choice is remembered. */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const toggle = () => {
    const next = !dark;
    setDark(next);
    if (next) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      // private mode: the choice just isn't remembered
    }
  };
  return (
    <button type="button" className="theme-toggle" aria-pressed={dark} onClick={toggle} title={header.darkMode}>
      <span aria-hidden="true">◐</span>
      <span className="visually-hidden">{header.darkMode}</span>
    </button>
  );
}

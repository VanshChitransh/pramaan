// Number and date formatting, plus a tiny fetch-JSON hook. Kept out of ui.tsx so that file only exports components.
import { useEffect, useState } from "react";

export const usd = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits, minimumFractionDigits: digits });

/** $3,734,795 → "$3.7M" for headline use; the exact figure goes in the title attribute. */
export const usdShort = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : usd(n);

export const pct = (n: number) => `${Math.round(n * 100)}%`;

/** "2027-07-16" → "16 Jul 2027", read as UTC so the date never shifts a day. */
export const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function useJson<T>(path: string) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    let live = true;
    fetch(path)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`))))
      .then((data: T) => live && setState({ data }))
      .catch((e: unknown) => live && setState({ error: String(e) }));
    return () => {
      live = false;
    };
  }, [path]);
  return state;
}

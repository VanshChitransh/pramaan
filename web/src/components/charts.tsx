// The Accuracy page's only chart: horizontal bars with the answer written next to each bar.
// Each system has one small mark and one colour (tone), the same in every chart and table.
import type { ReactNode } from "react";
import type { Mark } from "../evalView";

/** Simple drawn glyphs: our own mark, a generic four-point sparkle for the Gemini runs, "</>" for the keyword checker. */
export function SystemMark({ mark }: { mark: Mark }) {
  if (mark === "ours") return <img className="sysmark" src="/brand-mark.svg" alt="" width="24" height="24" />;
  const sparkle = "M12 2C12.6 7.6 16.4 11.4 22 12 16.4 12.6 12.6 16.4 12 22 11.4 16.4 7.6 12.6 2 12 7.6 11.4 11.4 7.6 12 2Z";
  return (
    <svg className={`sysmark sysmark--${mark}`} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect width="24" height="24" rx="6" className="sysmark__bg" />
      {mark === "gemini" && <path d={sparkle} transform="translate(3 3) scale(.75)" className="sysmark__fg" />}
      {mark === "gemini-pro" && (
        <>
          <path d={sparkle} transform="translate(2 5) scale(.62)" className="sysmark__fg" />
          <path d={sparkle} transform="translate(13 2) scale(.38)" className="sysmark__fg" />
        </>
      )}
      {mark === "code" && <text x="12" y="16" textAnchor="middle" className="sysmark__text">{"</>"}</text>}
      {mark === "paper" && <path d="M7 5h7l3 3v11H7z M10 11h5 M10 14h5" className="sysmark__line" />}
    </svg>
  );
}

export function SystemLabel({ mark, name, sub }: { mark: Mark; name: string; sub?: string }) {
  return (
    <span className="syslabel">
      <SystemMark mark={mark} />
      <span>
        <span className="syslabel__name">{name}</span>
        {sub && <span className="syslabel__sub">{sub}</span>}
      </span>
    </span>
  );
}

export type BarRow = { key: string; mark: Mark; name: string; sub?: string; tone: string; share: number; value: ReactNode; note?: ReactNode };

/** One row per system: who · bar (share of the full width) · the answer in words. */
export function Bars({ label, rows }: { label: string; rows: BarRow[] }) {
  return (
    <ul className="hbars" role="list" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className={`hbars__row tone--${r.tone}`}>
          <SystemLabel mark={r.mark} name={r.name} sub={r.sub} />
          <span className="hbars__bar">
            <span className="hbars__track" aria-hidden="true"><span className="hbars__fill" style={{ inlineSize: `${Math.max(0, Math.min(1, r.share)) * 100}%` }} /></span>
            <span className="hbars__value">{r.value}</span>
          </span>
          {r.note && <span className="hbars__note">{r.note}</span>}
        </li>
      ))}
    </ul>
  );
}

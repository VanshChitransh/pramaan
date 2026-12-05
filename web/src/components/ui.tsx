import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { refs, results, connect } from "../content";
import { navigate } from "../nav";
import type { Verdict } from "../types";

/** <a> that switches page without a reload for our own "/..." paths; everything else is a normal link. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || !href.startsWith("/") || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={go} {...rest} />;
}

/** The deck's slide header: small terracotta tag, Tiro heading with an italic accent. */
export function SectionHead({ id, tag, heading, accent, level = 2, children }: {
  id: string; tag: string; heading: string; accent?: string; level?: 1 | 2; children?: ReactNode;
}) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <header className="section-head">
      <p className="tag">{tag}</p>
      <H id={id}>{heading}{accent && <> <em>{accent}</em></>}</H>
      {children}
    </header>
  );
}

const refKeys = Object.keys(refs) as (keyof typeof refs)[];

/** [n] pointing at the numbered source list in the footer. */
export function Footnote({ source }: { source: keyof typeof refs }) {
  const n = refKeys.indexOf(source) + 1;
  return (
    <a className="footnote" href={`#src-${source}`} aria-label={`Source ${n}: ${refs[source].title}`}>
      [{n}]
    </a>
  );
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`badge badge--${verdict.toLowerCase()}`}>{results.verdicts[verdict]}</span>;
}

/** Confidence as a short bar plus the number, so it never relies on the bar alone. */
export function Confidence({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <span className="confidence" title={`Confidence ${pct}%`}>
      <span className="confidence__track" aria-hidden="true"><span style={{ inlineSize: `${pct}%` }} /></span>
      <span>{pct}%</span>
    </span>
  );
}

export function CopyBox({ label, text, multiline = false }: { label: string; text: string; multiline?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div className="copybox">
      <span className="copybox__label">{label}</span>
      <div className="copybox__row">
        {multiline ? <pre><code>{text}</code></pre> : <code>{text}</code>}
        <button
          type="button"
          className="copybox__button"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
          aria-label={`${connect.copy}: ${label}`}
        >
          <span aria-live="polite">{copied ? connect.copied : connect.copy}</span>
        </button>
      </div>
    </div>
  );
}

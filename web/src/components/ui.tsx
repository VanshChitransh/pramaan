import { useEffect, useState, type AnchorHTMLAttributes, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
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

/** Light syntax colouring for the two languages we show: shell commands and JSON configs. */
function highlight(code: string, lang: "shell" | "json" | "url"): ReactNode {
  if (lang === "url") return <span className="tok-str">{code}</span>;
  if (lang === "json") {
    return code.split(/("(?:[^"\\]|\\.)*"\s*:?)/g).map((part, i) =>
      part.startsWith('"') ? <span key={i} className={part.trimEnd().endsWith(":") ? "tok-key" : "tok-str"}>{part}</span> : part);
  }
  return code.split(/(\s+)/).map((w, i) =>
    <span key={i} className={i === 0 ? "tok-cmd" : w.startsWith("-") ? "tok-flag" : /^https?:/.test(w) ? "tok-str" : undefined}>{w}</span>);
}

export type Snippet = { name: string; file: string; code: string; lang: "shell" | "json" | "url" };

/** Copy button: clipboard icon, says "Copied" for a moment after a click. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button type="button" className="code__copy" onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))} aria-label={`${connect.copy}: ${label}`}>
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {copied ? <path d="M5 12l5 5L20 7" /> : <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>}
      </svg>
      <span aria-live="polite">{copied ? connect.copied : connect.copy}</span>
    </button>
  );
}

/** A dark code block with a file bar and a copy button. Shell lines get a "$" prompt that is not copied. */
export function CodeBlock({ snippet, tabs, panel }: { snippet: Snippet; tabs?: ReactNode; panel?: HTMLAttributes<HTMLPreElement> }) {
  return (
    <div className="code">
      <div className="code__bar">
        {tabs ?? <span className="code__file">{snippet.file}</span>}
        <CopyButton text={snippet.code} label={`${snippet.name}, ${snippet.file}`} />
      </div>
      {tabs && <div className="code__file code__file--sub">{snippet.file}</div>}
      <pre tabIndex={0} aria-label={`${snippet.name}: ${snippet.file}`} {...panel}><code>{snippet.lang === "shell" && <span className="tok-prompt" aria-hidden="true">$ </span>}{highlight(snippet.code, snippet.lang)}</code></pre>
    </div>
  );
}

/** One code block per MCP client, switched by tabs (arrow keys move between tabs). */
export function CodeTabs({ label, snippets }: { label: string; snippets: Snippet[] }) {
  const [active, setActive] = useState(0);
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = (active + step + snippets.length) % snippets.length;
    setActive(next);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  const tabs = (
    <div className="code__tabs" role="tablist" aria-label={label} onKeyDown={move}>
      {snippets.map((s, i) => (
        <button key={s.name} type="button" role="tab" id={`client-tab-${i}`} aria-controls="client-panel" aria-selected={i === active} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>{s.name}</button>
      ))}
    </div>
  );
  return <CodeBlock snippet={snippets[active]} tabs={tabs} panel={{ role: "tabpanel", id: "client-panel", "aria-label": undefined, "aria-labelledby": `client-tab-${active}` }} />;
}

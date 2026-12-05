import { useCallback, useEffect, useRef, useState } from "react";
import { results as t, value } from "../content";
import type { Alternative, Citation, ComplianceResult, Considered, Disposition, Finding, LeadTime, RiskExtra, RiskItem, ShownResult } from "../types";
import { day, pct, usd } from "../format";
import { Confidence, VerdictBadge } from "./ui";

type Open = { source: Citation; url: string; title: string };
type Docs = { specUrl?: string; submittalUrl?: string };

/** Button showing a short quote; opens the PDF panel at the cited page. */
function QuoteButton({ source, url, title, onOpen }: { source: Citation; url?: string; title: string; onOpen: (o: Open) => void }) {
  const href = source.url ?? url;
  const page = source.page ? ` (p.${source.page})` : "";
  const body = <>“{source.quote}”<span className="quote__page">{page}</span>{!source.verified && <span className="quote__warn"> unverified</span>}</>;
  if (!href) return <span className="quote">{body}</span>;
  return (
    <button type="button" className="quote" onClick={() => onOpen({ source, url: href, title })}>
      {body}
    </button>
  );
}

/** A DEVIATES the model found but the checks couldn't prove (engine v3 keeps it, flagged). */
const possible = (f: Finding) => f.verdict === "DEVIATES" && f.verified === false;

const shown = (v: unknown, unit?: string) =>
  `${Array.isArray(v) ? v.join(" / ") : typeof v === "object" && v ? `${(v as { min: number }).min} to ${(v as { max: number }).max}` : typeof v === "number" ? v.toLocaleString("en-US") : String(v)}${unit ? ` ${unit}` : ""}`;

export function FindingsTable({ findings, docs, onOpen, caption }: { findings: Finding[]; docs: Docs; onOpen: (o: Open) => void; caption: string }) {
  return (
    <div className="table-scroll">
      <table className="findings">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>{t.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {findings.map((f) => (
            <tr key={f.req.id} className={`findings__row findings__row--${possible(f) ? "possible" : f.verdict.toLowerCase()}`}>
              <th scope="row" data-label={t.columns[0]}>
                <span className="findings__attr">{f.req.attribute}</span>
                <span className="findings__ref">{f.req.article_ref}</span>
              </th>
              <td data-label={t.columns[1]}>{possible(f) ? <span className="badge badge--possible">{t.possible}</span> : <VerdictBadge verdict={f.verdict} />}</td>
              <td data-label={t.columns[2]}>
                <QuoteButton source={f.spec_source} url={docs.specUrl} title={`${t.columns[2]}: ${f.req.attribute}`} onOpen={onOpen} />
              </td>
              <td data-label={t.columns[3]}>
                {f.submitted ? (
                  <>
                    <span className="findings__value">{shown(f.submitted.value, f.submitted.unit)}</span>
                    <QuoteButton source={f.submitted.source} url={docs.submittalUrl} title={`${t.columns[3]}: ${f.req.attribute}`} onOpen={onOpen} />
                    {f.submitted.source.ocr && <span className="findings__ocr">{f.submitted.source.ocr === "tesseract" ? t.ocrTesseract : t.ocrModel}</span>}
                  </>
                ) : (
                  <span className="muted">{t.noQuote}</span>
                )}
              </td>
              <td data-label={t.columns[4]}>
                {f.comparison_text}
                {f.reason_if_not_sure && <span className="findings__reason">{f.reason_if_not_sure}</span>}
                {possible(f) && <span className="findings__possible">{f.unverified_reason ?? t.possibleWhy}</span>}
              </td>
              <td data-label={t.columns[5]}><Confidence value={f.confidence} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The reviewer's call at the top: decision badge, numbered comments, the letter to copy or download. */
function DecisionPanel({ d }: { d: Disposition }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);
  const tone = { Approved: "ok", "Approved as noted": "note", "Revise and resubmit": "warn", Rejected: "bad" }[d.decision];
  return (
    <section className={`decision decision--${tone}`} aria-labelledby="decision-title">
      <p id="decision-title" className="tag">{t.decisionTitle}</p>
      <p className="decision__badge">{d.decision}</p>
      <p>{d.reason}</p>
      {d.comments.length > 0 && (
        <details className="decision__more">
          <summary>{t.decisionComments} ({d.comments.length})</summary>
          <ol className="decision__comments">
            {d.comments.map((c) => (
              <li key={c.n}>
                <b>{c.article_ref} {c.attribute}</b> <span className="muted">({c.severity}{c.blocking ? ", blocking" : ""})</span>
                <span className="decision__finding">{c.finding}</span>
                <span className="muted">{c.action}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="decision__actions">
        <button type="button" className="button button--secondary" onClick={() => navigator.clipboard?.writeText(d.letter).then(() => setCopied(true))}>
          <span aria-live="polite">{copied ? t.copiedLetter : t.copyLetter}</span>
        </button>
        <a className="button button--secondary" download="review-letter.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(d.letter)}`}>{t.downloadLetter}</a>
      </p>
    </section>
  );
}

function Summary({ c, cost, ms }: { c: ComplianceResult; cost: number; ms: number }) {
  const s = c.summary;
  const chips: [string, string, string][] = [
    [t.chips.complies, String(s.complies), "complies"],
    [t.chips.deviates, String(s.deviates), "deviates"],
    [t.chips.missing, String(s.missing), "missing"],
    [t.chips.not_sure, String(s.not_sure), "not_sure"],
    [t.chips.coverage, `${Math.round(s.coverage * 100)}%`, "plain"],
    [t.chips.cost, usd(cost, 3), "plain"],
    [t.chips.seconds, `${Math.round(ms / 1000)} s`, "plain"],
  ];
  return (
    <dl className="chips" aria-label={t.summaryLabel}>
      {chips.map(([label, val, tone]) => (
        <div key={label} className={`chip chip--${tone}`}><dt>{label}</dt><dd>{val}</dd></div>
      ))}
    </dl>
  );
}

function PdfPanel({ open, onClose }: { open: Open; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const { source, url, title } = open;
  const words = source.quote.split(/\s+/).slice(0, 6).join(" ");
  const src = `${url}#page=${source.page ?? 1}&search=${encodeURIComponent(words)}`;
  return (
    <aside className="pdf-panel" role="dialog" aria-label={title}>
      <div className="pdf-panel__head">
        <div>
          <p className="tag">{source.doc}{source.page ? `, page ${source.page}` : ""}</p>
          <p className="pdf-panel__quote"><mark>{source.quote}</mark></p>
          <p className={source.verified ? "pdf-panel__ok" : "pdf-panel__bad"}>{source.verified ? t.panelVerified : t.panelNotVerified}</p>
        </div>
        <button ref={closeRef} type="button" className="button button--secondary pdf-panel__close" onClick={onClose}>{t.panelClose}</button>
      </div>
      <iframe key={src} className="pdf-panel__frame" src={src} title={`${source.doc} PDF`} />
      <p className="pdf-panel__foot">
        <a href={`${url}#page=${source.page ?? 1}`} target="_blank" rel="noreferrer">{t.panelOpen}</a> {t.panelFind}
      </p>
    </aside>
  );
}

/** P10 to P90 range on a weeks axis, P50 marked. */
function LeadTimeBar({ lt }: { lt: LeadTime }) {
  if (!lt.weeks) return null;
  const { p10, p50, p90 } = lt.weeks;
  const max = Math.ceil((p90 * 1.2) / 10) * 10;
  const x = (w: number) => 20 + (w / max) * 560;
  const ticks = Array.from({ length: max / 10 + 1 }, (_, i) => i * 10);
  return (
    <svg className="ltbar" viewBox="0 0 600 84" role="img" aria-label={`Lead time ${p10} to ${p90} weeks, most likely ${p50} weeks`}>
      {ticks.map((w) => (
        <g key={w}>
          <line x1={x(w)} x2={x(w)} y1={22} y2={56} className="ltbar__grid" />
          <text x={x(w)} y={74} textAnchor="middle" className="ltbar__tick">{w}</text>
        </g>
      ))}
      <rect x={x(p10)} y={28} width={x(p90) - x(p10)} height={22} rx={4} className="ltbar__range"><title>{`P10 ${p10} wk to P90 ${p90} wk`}</title></rect>
      <line x1={x(p50)} x2={x(p50)} y1={22} y2={56} className="ltbar__p50" />
      <text x={x(p10)} y={16} textAnchor="middle" className="ltbar__label">P10 {p10}</text>
      <text x={x(p50)} y={16} textAnchor="middle" className="ltbar__label ltbar__label--strong">P50 {p50}</text>
      <text x={x(p90)} y={16} textAnchor="middle" className="ltbar__label">P90 {p90}</text>
    </svg>
  );
}

function SourceList({ sources }: { sources: Citation[] }) {
  if (!sources.length) return null;
  return (
    <details className="sources">
      <summary>{t.sources} ({sources.length})</summary>
      <ul>
        {sources.map((s, i) => (
          <li key={i}>
            {s.url ? <a href={s.url}>{s.doc}</a> : s.doc}{s.row ? `, row ${s.row}` : ""}: “{s.quote}”
          </li>
        ))}
      </ul>
    </details>
  );
}

function VendorStated({ lt }: { lt: LeadTime }) {
  const v = lt.vendor_stated!;
  const said = v.weeks ? `${v.weeks.low === v.weeks.high ? v.weeks.low : `${v.weeks.low} to ${v.weeks.high}`} weeks${v.clock_start === "ARO" ? " ARO" : ""}` : "conflicting lead times";
  return (
    <div className="vendor">
      <p><b>{lt.weeks ? t.vendorStates(said, lt.weeks.p50) : said}</b> {v.note}</p>
      <SourceList sources={v.sources} />
    </div>
  );
}

function LeadCard({ lt }: { lt: LeadTime }) {
  return (
    <article className="card">
      <h3>{lt.status === "OK" ? t.leadTitle : t.leadNotSure}</h3>
      {lt.weeks ? <LeadTimeBar lt={lt} /> : <p>{lt.reason_if_not_sure}</p>}
      {lt.vendor_stated && <VendorStated lt={lt} />}
      <p className="muted">{t.clock[lt.clock_start]} Weeks.</p>
      {lt.drivers.length > 0 && <ul className="card__list">{lt.drivers.map((d) => <li key={d}>{d}</li>)}</ul>}
      <SourceList sources={lt.sources} />
    </article>
  );
}

/** Chance of slipping (Monte Carlo) and cost of delay as "up to", at a $/day the visitor can change. */
function SlipAndCost({ r }: { r: RiskItem & RiskExtra }) {
  const ms = r.milestone_slip_days, mc = r.monte_carlo;
  // Default $/day: the one the result itself used (its upper-end cost ÷ its slip), else STL's figure for 60 MW.
  const used = r.cost_of_delay_usd && ms?.p90 ? r.cost_of_delay_usd.p90 / ms.p90 : 0;
  const [rate, setRate] = useState(Math.round(used || value.perMwDay * 60));
  const $ = (days: number) => usd(days * Math.max(0, rate));
  return (
    <div className="mc">
      <h4>{t.mcTitle}</h4>
      {r.p_miss !== undefined && <p>{t.mcItem(pct(r.p_miss))}</p>}
      {mc && <p>{t.mcAll(pct(mc.independent.p_milestone_slips), pct(mc.comonotonic.p_milestone_slips), mc.independent.n)}</p>}
      {mc && <p className="muted">{t.mcNote}</p>}
      <label className="field"><span>{t.rateLabel}</span><input type="number" min={0} step={1000} value={rate} onChange={(e) => setRate(e.target.valueAsNumber || 0)} /></label>
      <p className="muted">{t.rateNote}</p>
      {ms && <p>{t.costItem($(ms.p50), $(ms.p90))}</p>}
      {mc && <p>{t.costAll($(mc.independent.slip_days.p50), $(mc.independent.slip_days.p90))}</p>}
    </div>
  );
}

function RiskCard({ r }: { r: RiskItem & RiskExtra }) {
  // slip_days = days late vs the need date; the milestone only moves once float is used up (extra field from core/risk.ts).
  const ms = r.milestone_slip_days;
  return (
    <article className="card">
      <h3>
        {r.status === "OK" ? t.riskTitle : t.riskNotSure}{" "}
        {r.risk_level && <span className={`badge badge--risk-${r.risk_level.toLowerCase()}`}>{r.risk_level.toLowerCase()} risk</span>}
      </h3>
      <dl className="facts">
        <div><dt>{t.needDate}</dt><dd>{day(r.required_on_site)}</dd></div>
        {r.expected_arrival && <div><dt>{t.arrival}</dt><dd>{day(r.expected_arrival.p50)} <span className="muted">(P50), {day(r.expected_arrival.p90)} (P90)</span></dd></div>}
        <div><dt>{t.float}</dt><dd>{r.total_float_days} days</dd></div>
        {r.slip_days && <div><dt>{t.late}</dt><dd>{r.slip_days.p50} days <span className="muted">(P50), {r.slip_days.p90} (P90)</span></dd></div>}
        {ms && <div><dt>{t.slip}</dt><dd>{ms.p50} days <span className="muted">(P50), {ms.p90} (P90)</span></dd></div>}
      </dl>
      {r.status === "OK" && <SlipAndCost r={r} />}
      <p className="muted">{r.on_critical_path ? t.criticalPath : t.offCriticalPath}. Activity {r.activity_id}.</p>
      <p>{r.status === "OK" ? r.explanation : r.reason_if_not_sure ?? r.explanation}</p>
      <SourceList sources={r.sources} />
    </article>
  );
}

function AltCard({ a, onOpen }: { a: Alternative; onOpen: (o: Open) => void }) {
  const s = a.spec_fit.summary;
  return (
    <article className="card">
      <h3>{a.manufacturer} {a.model}</h3>
      <p className="alt__line">
        <span className="badge badge--complies">{s.complies} complies</span>{" "}
        <span className="badge badge--deviates">{s.deviates} deviates</span>{" "}
        <span className="badge badge--missing">{s.missing} missing</span>{" "}
        <span className="badge badge--not_sure">{s.not_sure} not sure</span>
      </p>
      {a.lead_time?.weeks && <p>{t.leadTitle}: {a.lead_time.weeks.p10} to {a.lead_time.weeks.p90} weeks (P50 {a.lead_time.weeks.p50}).</p>}
      <p><a href={a.datasheet_url} target="_blank" rel="noreferrer">{t.altDatasheet}</a></p>
      <details>
        <summary>{t.altShow}</summary>
        <FindingsTable findings={a.spec_fit.findings} docs={{ submittalUrl: a.datasheet_url }} onOpen={onOpen} caption={`${a.manufacturer} ${a.model} against the spec`} />
      </details>
    </article>
  );
}

/** Not checked by the engine = screened out by code, failed to download, or ranked below the ones we checked. */
const preCheck = (c: Considered) => /^(screened out|could not retrieve|passed the screen but ranked)/.test(c.reason);

function NoAlternative({ considered }: { considered: Considered[] }) {
  const checked = considered.filter((c) => !preCheck(c)), rest = considered.filter(preCheck);
  const item = (c: Considered) => (
    <li key={c.url}><a href={c.url} target="_blank" rel="noreferrer">{c.title || c.url}</a>{c.maker ? ` (${c.maker})` : ""}: {c.reason}</li>
  );
  return (
    <div className="card">
      <h3>{t.altNone}</h3>
      {considered.length > 0 && <p className="muted">{t.altNoneWhy}</p>}
      {checked.length > 0 && <ul className="card__list">{checked.map(item)}</ul>}
      {rest.length > 0 && (
        <details>
          <summary>{t.altMore(rest.length)}</summary>
          <ul className="card__list">{rest.map(item)}</ul>
        </details>
      )}
    </div>
  );
}

export function Results({ result, docs }: { result: ShownResult; docs: Docs }) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const c = result.compliance;
  return (
    <div className="results">
      {result._placeholder && <p className="banner banner--placeholder" role="note">{result._placeholder}</p>}
      {result.status === "ERROR" && <p className="banner banner--error" role="alert"><b>{"Error: "}</b>{result.error}</p>}
      {c && (
        <>
          <h2 className="results__title">{[c.manufacturer, c.model].filter(Boolean).join(" ") || t.untitled} <span className="muted">against spec {c.spec_section}, {c.equipment_type}</span></h2>
          {c.disposition && <DecisionPanel d={c.disposition} />}
          <Summary c={c} cost={c.cost_usd} ms={c.latency_ms} />
          <p className="muted">{t.quoteHint}</p>
          <FindingsTable findings={c.findings} docs={docs} onOpen={setOpen} caption={t.tableCaption} />
        </>
      )}
      {(result.lead_time || result.risk) && (
        <div className="chain-cards">
          {result.lead_time && <LeadCard lt={result.lead_time} />}
          {result.risk && <RiskCard r={result.risk as RiskItem & RiskExtra} />}
        </div>
      )}
      {result.alternatives && (
        <>
          <h2 className="results__sub">{t.altTitle}</h2>
          {result.alternatives.length ? (
            <div className="chain-cards">{result.alternatives.map((a) => <AltCard key={a.datasheet_url} a={a} onOpen={setOpen} />)}</div>
          ) : (
            <NoAlternative considered={result.discovery?.considered ?? []} />
          )}
        </>
      )}
      {open && <PdfPanel open={open} onClose={close} />}
    </div>
  );
}

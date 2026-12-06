import { useState, type ReactNode } from "react";
import { value as t, who } from "../content";
import type { ShownResult } from "../types";
import { day, usd, usdShort } from "../format";
import { Footnote, SectionHead } from "./ui";

/** The sample's chain, every number read from the result file (never typed into the copy). */
function Chain({ r }: { r: ShownResult }) {
  const dev = r.compliance?.findings.find((f) => f.verdict === "DEVIATES");
  const nDev = r.compliance?.findings.filter((f) => f.verdict === "DEVIATES").length ?? 0;
  const risk = r.risk;
  const days = r.compliance?.expected_resubmit_days;
  if (!dev || !risk?.expected_arrival) return null;
  // slip_days is days late vs the need date; the milestone slip is the separate CPM number from core/risk.ts.
  const ms = (risk as typeof risk & { milestone_slip_days?: { p50: number; p90: number } }).milestone_slip_days;
  const late = Math.round((Date.parse(risk.expected_arrival.p50) - Date.parse(risk.required_on_site)) / 864e5);
  const steps = [
    { big: nDev > 1 ? `${nDev} deviations` : "1 deviation", body: <>{nDev > 1 ? "First: " : ""}{dev.req.attribute} ({dev.req.article_ref}): {dev.comparison_text}</> },
    days !== undefined && { big: `${days} days`, body: <>for a resubmittal. That's the median review time across 13 submittal logs. <Footnote source="submittalkit" /></> },
    { big: day(risk.expected_arrival.p50), body: <>P50 arrival, {late > 0 ? `${late} days after` : `${-late} days before`} the {day(risk.required_on_site)} need date.</> },
    ms && { big: `${ms.p50} days`, body: <>of milestone slip once the float is used up (P90: {ms.p90} days).</> },
    risk.cost_of_delay_usd && {
      big: risk.cost_of_delay_usd.p50 > 0 ? `up to ${usdShort(risk.cost_of_delay_usd.p50)}` : "$0",
      body: <>at most, at P50 ({usd(risk.cost_of_delay_usd.p50)}; P90: up to {usd(risk.cost_of_delay_usd.p90)}). The rate is STL Partners' "as much as" $14.2M a month for a 60 MW data center: an upper end, not a typical cost. <Footnote source="stl" /></>,
    },
  ].filter(Boolean) as { big: string; body: ReactNode }[];
  return (
    <ol className="value-chain" aria-label={t.chainLabel}>
      {steps.map((s) => <li key={s.big}><b>{s.big}</b><span>{s.body}</span></li>)}
    </ol>
  );
}

function Calculator({ defaultDays }: { defaultDays: number }) {
  const [mw, setMw] = useState(60);
  const [days, setDays] = useState(defaultDays);
  const cost = Math.max(0, mw) * Math.max(0, days) * t.perMwDay;
  return (
    <div className="card calc">
      <h3>{t.calcTitle}</h3>
      <div className="calc__inputs">
        <label className="field"><span>{t.calcMw}</span><input type="number" min={1} max={2000} value={mw} onChange={(e) => setMw(e.target.valueAsNumber || 0)} /></label>
        <label className="field"><span>{t.calcDays}</span><input type="number" min={0} max={730} value={days} onChange={(e) => setDays(e.target.valueAsNumber || 0)} /></label>
      </div>
      <p className="calc__out"><span>{t.calcResult}</span> <output>{usd(cost)}</output></p>
      <p className="muted">{t.calcFormula(usd(t.perMwDay))}</p>
      <p className={t.verified ? "muted" : "banner banner--placeholder"}>{t.calcFlag} <Footnote source="stl" /></p>
    </div>
  );
}

/** On the result page: the chain from this result's deviation to dollars, plus the calculator. */
export function CostOfDelay({ result }: { result: ShownResult }) {
  if (!result.compliance?.findings.some((f) => f.verdict === "DEVIATES") || !result.risk?.expected_arrival) return null;
  return (
    <section id="value" className="section section--sky value" aria-labelledby="value-title">
      <div className="container">
        <SectionHead id="value-title" tag={t.tag} heading={t.heading} accent={t.accent}>
          <p className="lead">{t.lead}</p>
        </SectionHead>
        <div className="value__grid">
          <Chain r={result} />
          <Calculator defaultDays={(result.risk as { milestone_slip_days?: { p50: number } }).milestone_slip_days?.p50 ?? 30} />
        </div>
      </div>
    </section>
  );
}

const MARK = { yes: "✓", no: "✗", unknown: "?" } as const;

/** On the home page: what other tools do, one short mark per cell, each with its source. */
const LOGO: Record<string, string> = {
  "Trunk Tools": "/logos/trunk-tools.png",
  Procore: "/logos/procore.png",
  Autodesk: "/logos/autodesk.png",
  Primepoint: "/logos/primepoint.png",
};

export function WhoDoesWhat() {
  return (
    <section id="compare" className="section who-section" aria-labelledby="who-title">
      <div className="container">
        <SectionHead id="who-title" tag={t.whoTag} heading={t.whoTitle}>
          <p className="muted">{t.whoNote}</p>
        </SectionHead>
        <div className="table-scroll">
          <table className="who">
            <caption className="visually-hidden">{t.whoTitle}</caption>
            <thead>
              <tr>
                <th scope="col"><span className="visually-hidden">Feature</span></th>
                {who.rows.map((row) => (
                  <th key={row.name} scope="col" className={row.ours ? "who__ours" : undefined}>
                    <span className="who__tool"><img src={LOGO[row.name] ?? "/brand-mark.svg"} alt="" width={28} height={28} />{row.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {who.columns.slice(1).map((feature, i) => (
                <tr key={feature}>
                  <th scope="row">{feature}</th>
                  {who.rows.map((row) => {
                    const c = row.cells[i];
                    return (
                      <td key={row.name} className={row.ours ? "who__ours" : undefined}>
                        <span className={`who__mark who__mark--${c.mark}`} aria-hidden="true">{MARK[c.mark]}</span>
                        <span className="visually-hidden">{t.whoLegend[c.mark]}</span>
                        {c.note && <span className="who__note"> {c.note}</span>}
                        {c.ref && <Footnote source={c.ref} />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="who__legend" aria-hidden="true">
          {(["yes", "no", "unknown"] as const).map((m) => <span key={m}><span className={`who__mark who__mark--${m}`}>{MARK[m]}</span> {t.whoLegend[m]}</span>)}
        </p>
      </div>
    </section>
  );
}

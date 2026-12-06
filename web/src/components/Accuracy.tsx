import type { ReactNode } from "react";
import { accuracy as t } from "../content";
import { aecRows, aecTakeaway, alarms, caughtText, systems } from "../evalView";
import { pct, useJson } from "../format";
import type { EvalResults } from "../types";
import { Bars } from "./charts";
import { SectionHead } from "./ui";

/** A chart block: the question as the title, one computed takeaway, then the chart. */
function Question({ id, title, takeaway, note, children }: { id: string; title: string; takeaway: string; note?: string; children: ReactNode }) {
  return (
    <section className="question" aria-labelledby={id}>
      <h3 id={id} className="question__title">{title}</h3>
      <p className="question__takeaway">{takeaway}</p>
      {children}
      {note && <p className="muted question__note">{note}</p>}
    </section>
  );
}


/** Pramaan's own scorecard, one honest line on plain AI, then what you get that a plain call doesn't give. */
function Scorecard({ data, note }: { data: EvalResults; note?: string }) {
  const list = systems(data);
  const o = list.find((s) => s.ours);
  const flash = list.find((s) => s.id === "b1");
  if (!o) return null;
  return (
    <>
      <dl className="counts">
        <div><dt>{t.score.caught}</dt><dd>{caughtText(o)}</dd></div>
        <div><dt>{t.score.alarms}</dt><dd>{o.caught?.falseAlarms ?? "n/a"}</dd></div>
        <div><dt>{t.score.check}</dt><dd>{pct(o.checkable)}</dd></div>
      </dl>
      {flash && <p className="muted">{t.score.baseline(caughtText(flash), alarms(flash.caught?.falseAlarms ?? 0))}</p>}
      <section className="question" aria-labelledby="gets">
        <h3 id="gets" className="question__title">{t.score.getsTitle}</h3>
        <div className="table-scroll">
          <table className="plain">
            <thead><tr>{t.score.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{t.score.rows.map(([what, plain, ours]) => <tr key={what}><th scope="row">{what}</th><td>{plain}</td><td><b>{ours}</b></td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <details className="more">
        <summary>{t.experts.summary}</summary>
        <div className="table-scroll">
          <table className="plain">
            <thead><tr>{t.experts.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.label}</th>
                  {(["precision", "recall", "f1"] as const).map((m) => (
                    <td key={m}>{pct(s.deviates[m].v)}{m === "f1" && s.deviates[m].lo != null && <span className="muted"> ({pct(s.deviates[m].lo)} to {pct(s.deviates[m].hi)})</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">{t.experts.note} {note}</p>
      </details>
    </>
  );
}

function Counts({ cases, rows, problems }: { cases: number; rows: number; problems: number }) {
  return (
    <dl className="counts">
      <div><dt>{t.counts.cases}</dt><dd>{cases}</dd></div>
      <div><dt>{t.counts.rows}</dt><dd>{rows}</dd></div>
      <div><dt>{t.counts.problems}</dt><dd>{problems}</dd></div>
    </dl>
  );
}

export function Accuracy() {
  const { data, error } = useJson<EvalResults>("/eval/results.json");
  const ts = data?.test_set, t2 = data?.test2;

  return (
    <>
      <section className="section accuracy" aria-labelledby="accuracy-title">
        <div className="container">
          <SectionHead id="accuracy-title" tag={t.tag} heading={t.heading} accent={t.accent} level={1}>
            <p className="lead">{t.lead}</p>
          </SectionHead>
          {!data && !error && <p role="status">{t.loading}</p>}
          {error && <p className="banner banner--error" role="alert">{t.failed}</p>}
          {data?.placeholder && <p className="banner banner--placeholder banner--big" role="note">{t.placeholder}</p>}
        </div>
      </section>

      {data && ts && (
        <div className={data.placeholder ? "container questions is-placeholder" : "container questions"}>
          {t2 && (
            <section className="set" aria-labelledby="set-new">
              <p className="tag">{t2.title}</p>
              <h2 id="set-new">{t.newSet.question}</h2>
              <p className="lead">{t.newSet.lead}</p>
              <Counts cases={t2.cases} rows={t2.rows} problems={t2.deviates_rows} />
              <Scorecard data={{ ...data, systems: t2.systems, cases: [] }} note={t2.note} />
              <p className="muted">{t.newSet.report} <code>{t2.report}</code></p>
            </section>
          )}

          {data.specialists && (
            <section className="set" aria-labelledby="evidence">
              <p className="tag">{t.evidence.tag}</p>
              <h2 id="evidence">{t.evidence.title}</h2>
              <p className="muted">{t.evidence.note}</p>
              <ul className="evidence" role="list">
                {data.specialists.map((c) => (
                  <li key={c.id} className="card evidence__card">
                    <p className="tag">{c.name}</p>
                    <h3>{c.question}</h3>
                    <p className="evidence__number">{c.number}</p>
                    <p>{c.detail}</p>
                    <p className="evidence__label">{c.label}</p>
                    <p className="muted">{t.evidence.report} <code>{c.report}</code></p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.aecbench && (
            <Question id="q-aec" title={t.aec.title} takeaway={aecTakeaway(data)} note={t.aec.note}>
              {(() => {
                const rows = aecRows(data);
                const max = Math.max(...rows.map((r) => r.v)) * 1.15;
                return <Bars label={t.aec.title} rows={rows.map((r) => ({ ...r, share: r.v / max, value: <b>{r.v}</b> }))} />;
              })()}
            </Question>
          )}

        </div>
      )}
    </>
  );
}

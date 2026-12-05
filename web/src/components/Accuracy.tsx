import type { ReactNode } from "react";
import { accuracy as t } from "../content";
import { aecRows, aecTakeaway, alarms, answeredTakeaway, caughtTakeaway, caughtText, checkTakeaway, duration, limits, money, systems, type Sys } from "../evalView";
import { pct, useJson } from "../format";
import type { EvalResults } from "../types";
import { Bars, SystemLabel } from "./charts";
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

const who = (s: Sys) => ({ key: s.id, mark: s.mark, name: s.name, sub: s.sub, tone: s.tone });

/** One test set: counts, the three questions, and the side-by-side table. `data` carries that set's systems. */
function SetCharts({ id, data, problems, note }: { id: string; data: EvalResults; problems: number; note?: string }) {
  const list = systems(data);
  // A tool that answers a third of the rows is trivially "100% checkable"; leave it out of that chart and say why.
  const fair = list.filter((s) => s.coverage >= 0.5), few = list.filter((s) => s.coverage < 0.5);
  return (
    <>
      <Question id={`${id}-caught`} title={t.caught.title(problems)} takeaway={caughtTakeaway(data, list)} note={t.caught.note}>
        <Bars
          label={t.caught.title(problems)}
          rows={list.map((s) => ({
            ...who(s),
            share: s.deviates.recall.v,
            value: s.caught ? <><b>{s.caught.n}</b> of {s.caught.of} {t.caught.caughtWord}</> : <><b>{pct(s.deviates.recall.v)}</b> {t.caught.noCounts}</>,
            note: s.caught ? alarms(s.caught.falseAlarms) : undefined,
          }))}
        />
      </Question>
      <Question id={`${id}-check`} title={t.check.title} takeaway={checkTakeaway(fair)} note={[t.check.note, ...few.map((s) => t.check.left(s.name, pct(s.coverage)))].join(" ")}>
        <Bars label={t.check.title} rows={fair.map((s) => ({ ...who(s), share: s.checkable, value: <><b>{pct(s.checkable)}</b> {t.check.word}</> }))} />
      </Question>
      <Question id={`${id}-answered`} title={t.answered.title} takeaway={answeredTakeaway(list)} note={t.answered.note}>
        <Bars label={t.answered.title} rows={list.map((s) => ({ ...who(s), share: s.coverage, value: <><b>{pct(s.coverage)}</b> {t.answered.word}</> }))} />
      </Question>
      <section className="question" aria-labelledby={`${id}-table`}>
        <h3 id={`${id}-table`} className="question__title">{t.table.title}</h3>
        <p className="muted">{t.table.note}</p>
        <div className="table-scroll">
          <table className="compare">
            <caption className="visually-hidden">{t.table.title}</caption>
            <thead><tr>{t.table.columns.map((c, i) => <th key={c} scope="col">{i === 0 ? <span className="visually-hidden">{c}</span> : c}</th>)}</tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className={`tone--${s.tone}`}>
                  <th scope="row"><SystemLabel mark={s.mark} name={s.name} sub={s.sub} /></th>
                  <td data-label={t.table.columns[1]}>{caughtText(s)}</td>
                  <td data-label={t.table.columns[2]}>{s.caught ? s.caught.falseAlarms : "n/a"}</td>
                  <td data-label={t.table.columns[3]}>{pct(s.checkable)}{s.coverage < 0.5 ? ` ${t.few(pct(s.coverage))}` : ""}</td>
                  <td data-label={t.table.columns[4]}>{pct(s.coverage)}</td>
                  <td data-label={t.table.columns[5]}>{money(s.cost_usd_per_case)}</td>
                  <td data-label={t.table.columns[6]}>{duration(s.latency_s_p50)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="more">
          <summary>{t.experts.summary}</summary>
          <div className="table-scroll">
            <table className="plain">
              <thead><tr>{t.experts.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{s.label}</th>
                    <td>{s.model}</td>
                    {(["precision", "recall", "f1"] as const).map((m) => (
                      <td key={m}>{pct(s.deviates[m].v)} <span className="muted">({pct(s.deviates[m].lo)} to {pct(s.deviates[m].hi)})</span></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">{t.experts.note} {note}</p>
        </details>
      </section>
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
              <SetCharts id="new" data={{ ...data, systems: t2.systems, cases: [] }} problems={t2.deviates_rows} note={t2.note} />
              <aside className="afterfix" aria-labelledby="afterfix">
                <p className="tag">{t.newSet.afterFix}</p>
                <h3 id="afterfix">{t2.after_fix.label}: {t2.after_fix.caveat}</h3>
                <p>{t.newSet.afterFixLine(t2.after_fix.caught, t2.after_fix.of, t2.after_fix.false_alarms, t2.after_fix.flagged_checked, t2.after_fix.flagged_possible)}</p>
                <p className="muted">{t2.after_fix.what} {t.newSet.report} <code>{t2.after_fix.report}</code></p>
              </aside>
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

          <details className="more set">
            <summary>{t.oldSet.summary(ts.cases, ts.deviates_rows)}</summary>
            <p className="muted">{t.oldSet.lead}</p>
            <Counts cases={ts.cases} rows={ts.rows} problems={ts.deviates_rows} />
            <SetCharts id="old" data={data} problems={ts.deviates_rows} note={ts.note} />
            <details className="more">
              <summary>{t.cases.summary}</summary>
              <div className="table-scroll">
                <table className="plain">
                  <thead><tr>{t.cases.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                  <tbody>
                    {data.cases.map((c) => (
                      <tr key={c.id}>
                        <th scope="row">{c.title}</th>
                        <td>{c.deviates_found} of {c.deviates_total}</td>
                        <td>{c.correct} of {c.rows}</td>
                        <td>{c.not_sure}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </details>

          <section className="question" aria-labelledby="limits">
            <h2 id="limits" className="question__title">{t.limits.title}</h2>
            <p className="muted">{t.limits.note}</p>
            <ul className="limits" role="list">
              {limits(data).map((l) => (
                <li key={l.id} className="limits__item">
                  <span className={`badge badge--${l.status}`}>{t.limits.status[l.status]}</span>
                  <p className="limits__what">{l.what}</p>
                  <p className="limits__why">{l.why}</p>
                </li>
              ))}
            </ul>
            <details className="more">
              <summary>{t.limits.allRows(data.wrong.length)}</summary>
              <table className="findings">
                <thead><tr>{t.limits.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {data.wrong.map((w, i) => (
                    <tr key={i}>
                      <td data-label={t.limits.columns[0]}>{w.case_id}</td>
                      <th scope="row" data-label={t.limits.columns[1]}>{w.requirement}</th>
                      <td data-label={t.limits.columns[2]}>{w.expected}</td>
                      <td data-label={t.limits.columns[3]}>{w.got}</td>
                      <td data-label={t.limits.columns[4]}>{w.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
        </div>
      )}
    </>
  );
}

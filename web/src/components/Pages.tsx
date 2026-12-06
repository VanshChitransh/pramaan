// The three pages. App.tsx picks one by path.
import { accuracy, chain, resultPage as t, tryIt } from "../content";
import { headline } from "../evalView";
import { useJson } from "../format";
import type { EvalResults, ShownResult } from "../types";
import { Connect } from "./Connect";
import { Hero } from "./Hero";
import { Results } from "./Results";
import { TryIt, type Docs } from "./TryIt";
import { CostOfDelay, WhoDoesWhat } from "./Value";
import { Link, SectionHead } from "./ui";

/** The four specialists as one chain: each hands its answer to the next. */
function Chain() {
  return (
    <section className="section" aria-labelledby="chain-title">
      <div className="container">
        <SectionHead id="chain-title" tag={chain.tag} heading={chain.heading}>
          <p className="lead">{chain.lead}</p>
        </SectionHead>
        <ol className="steps steps--chain">
          {chain.steps.map((s) => (
            <li key={s.name}>
              <p className="tag">{s.name}</p>
              <b>{s.question}</b>
              <span>{s.does}</span>
              <em className="chain__hands">→ {s.hands}</em>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** One plain sentence about accuracy, computed from results.json, and a link to the evidence. */
function AccuracyCard() {
  const { data } = useJson<EvalResults>("/eval/results.json");
  return (
    <section className="section section--sky" aria-labelledby="acc-card-title">
      <div className="container">
        <div className="acc-card">
          <p className="tag">{accuracy.homeCard.tag}</p>
          <h2 id="acc-card-title">{accuracy.homeCard.title}</h2>
          <p className="acc-card__line">{data ? headline(data) : accuracy.loading}</p>
          <Link className="button button--primary" href="/accuracy">{accuracy.homeCard.link}</Link>
        </div>
      </div>
    </section>
  );
}

export function Home({ onDone }: { onDone: (r: ShownResult, d: Docs) => void }) {
  return (
    <>
      <Hero />
      <Chain />
      <TryIt onDone={onDone} />
      <AccuracyCard />
      <WhoDoesWhat />
      <Connect />
    </>
  );
}

/** /sample: the saved run. */
export function SamplePage() {
  const { data } = useJson<ShownResult>("/sample/result.json");
  return <ResultPage sample shown={data && { result: data, docs: {} }} />;
}

/** /sample and /result (the visitor's own last run, kept for this tab in sessionStorage). */
export function ResultPage({ sample, shown }: { sample: boolean; shown?: { result: ShownResult; docs: Docs } }) {
  return (
    <>
      <section className="section result-page" aria-labelledby="result-title">
        <div className="container">
          <p className="back"><Link href="/">← {t.back}</Link></p>
          <SectionHead id="result-title" tag={sample ? t.sampleTag : t.ownTag} heading={sample ? t.sampleTitle : t.ownTitle} level={1}>
            {sample && <p className="lead">{t.sampleNote}</p>}
          </SectionHead>
          {!shown && (sample ? <p role="status">{t.loading}</p> : <p>{t.none} <Link href="/sample">{tryIt.sample}</Link></p>)}
          {shown?.result.status === "NOT_SURE" && <div className="banner banner--unsure"><b>{tryIt.notSureTitle}</b> {tryIt.notSureBody}</div>}
          {shown && <Results result={shown.result} docs={shown.docs} />}
        </div>
      </section>
      {shown && <CostOfDelay result={shown.result} />}
    </>
  );
}

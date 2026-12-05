import { useEffect, useRef, useState, type FormEvent } from "react";
import { checkPdf, runPipeline, uploadPdf } from "../api";
import { tryIt as t } from "../content";
import type { ShownResult } from "../types";
import { Link, SectionHead } from "./ui";

type Phase =
  | { kind: "idle" }
  | { kind: "running"; started: number; upload: number }
  | { kind: "error"; message: string };

export type Docs = { specUrl?: string; submittalUrl?: string };

// Rough seconds at which each stage usually starts (a guide, not live progress).
const STAGE_AT = [0, 5, 20, 40, 55, 70];

function Elapsed({ started, upload }: { started: number; upload: number }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setS(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(id);
  }, [started]);
  const stage = upload < 100 ? 0 : Math.max(1, STAGE_AT.findLastIndex((at) => s >= at));
  return (
    <div className="progress" role="status">
      <p><b>{s} s</b> {upload < 100 && <span className="muted">upload {Math.round(upload)}%</span>}</p>
      <ol className="progress__stages">
        {t.stages.map((label, i) => (
          <li key={label} data-state={i < stage ? "done" : i === stage ? "now" : "todo"}>{label}</li>
        ))}
      </ol>
      <p className="muted">{t.stagesNote}</p>
    </div>
  );
}

/** Upload form. When a run finishes, onDone hands the result up and the app moves to /result. */
export function TryIt({ onDone }: { onDone: (result: ShownResult, docs: Docs) => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [fileError, setFileError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase.kind === "error") resultsRef.current?.focus();
  }, [phase.kind]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pick = (name: string) => (e.currentTarget.elements.namedItem(name) as HTMLInputElement).files?.[0];
    const spec = pick("spec");
    const sub = pick("submittal");
    if (!spec || !sub) return setFileError(t.bothNeeded);
    for (const f of [spec, sub]) {
      const verdict = checkPdf(f);
      if (verdict !== "ok") return setFileError(`${f.name}: ${t[verdict]}`);
    }
    setFileError(null);
    abort.current = new AbortController();
    const started = Date.now();
    setPhase({ kind: "running", started, upload: 0 });
    try {
      const progress = [0, 0];
      const track = (i: number) => (p: number) => {
        progress[i] = p;
        setPhase({ kind: "running", started, upload: (progress[0] + progress[1]) / 2 });
      };
      const [specUrl, submittalUrl] = await Promise.all([uploadPdf(spec, track(0)), uploadPdf(sub, track(1))]);
      setPhase({ kind: "running", started, upload: 100 });
      const result = await runPipeline(specUrl, submittalUrl, abort.current.signal);
      setPhase({ kind: "idle" });
      onDone(result, { specUrl, submittalUrl });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setPhase(abort.current?.signal.aborted ? { kind: "idle" } : { kind: "error", message });
    }
  }

  const running = phase.kind === "running";
  return (
    <section id="try" className="section try" aria-labelledby="try-title">
      <div className="container">
        <SectionHead id="try-title" tag={t.tag} heading={t.heading}>
          <p className="lead">{t.lead}</p>
        </SectionHead>
        <div className="try__grid">
          <form className="card try__form" onSubmit={onSubmit} aria-describedby="privacy-note">
            <label className="field">
              <span>{t.specLabel}</span>
              <input type="file" name="spec" accept="application/pdf,.pdf" disabled={running} />
            </label>
            <label className="field">
              <span>{t.submittalLabel}</span>
              <input type="file" name="submittal" accept="application/pdf,.pdf" disabled={running} />
            </label>
            {fileError && <p className="field__error" role="alert">{fileError}</p>}
            <div className="try__actions">
              <button type="submit" className="button button--primary" disabled={running}>{t.run}</button>
              {running && <button type="button" className="button button--secondary" onClick={() => abort.current?.abort()}>{t.cancel}</button>}
            </div>
            <p id="privacy-note" className="muted try__note">{t.privacy}</p>
          </form>
          <div className="card try__sample">
            <p>{t.sampleShort}</p>
            <Link className="button button--secondary" href={t.sampleHref}>{t.sample}</Link>
          </div>
        </div>
        <div ref={resultsRef} tabIndex={-1} className="try__out" aria-live="polite">
          {phase.kind === "running" && <Elapsed started={phase.started} upload={phase.upload} />}
          {phase.kind === "error" && (
            <div className="banner banner--error" role="alert"><b>{t.errorTitle}</b> {phase.message}</div>
          )}
        </div>
      </div>
    </section>
  );
}

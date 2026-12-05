import { useState } from "react";
import { Accuracy } from "./components/Accuracy";
import { Home, ResultPage, SamplePage } from "./components/Pages";
import { SiteFooter } from "./components/SiteFooter";
import { SiteHeader } from "./components/SiteHeader";
import type { Docs } from "./components/TryIt";
import { navigate, usePath } from "./nav";
import type { ShownResult } from "./types";

type Own = { result: ShownResult; docs: Docs };
const KEY = "pramaan-last-result";
const saved = (): Own | undefined => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
};

export default function App() {
  const path = usePath().replace(/\/+$/, "") || "/";
  const [own, setOwn] = useState<Own | undefined>(saved);
  const onDone = (result: ShownResult, docs: Docs) => {
    setOwn({ result, docs });
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ result, docs }));
    } catch {
      // storage full or blocked: the result still shows, it just won't survive a reload
    }
    navigate("/result");
  };
  return (
    <div id="top">
      <SiteHeader path={path} />
      <main id="main">
        {path === "/accuracy" ? <Accuracy /> : path === "/sample" ? <SamplePage /> : path === "/result" ? <ResultPage sample={false} shown={own} /> : <Home onDone={onDone} />}
      </main>
      <SiteFooter />
    </div>
  );
}

// Three pages, no router library: the path decides the page, links push history, Back/Forward pop it.
// vercel.json already sends every non-/api path to index.html, so /sample and /accuracy work on reload.
import { useEffect, useState } from "react";

export function navigate(href: string) {
  const samePath = new URL(href, location.href).pathname === location.pathname;
  history.pushState(null, "", href);
  dispatchEvent(new PopStateEvent("popstate"));
  // Same page, new #hash (e.g. "/#connect" from "/"): the path effect won't re-run, so scroll here.
  if (samePath && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView?.();
}

/** Current pathname; re-renders on navigate() and Back/Forward, then scrolls to the #hash or the top. */
export function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  useEffect(() => {
    const id = location.hash.slice(1);
    const el = id && document.getElementById(id);
    if (el) el.scrollIntoView?.();
    else window.scrollTo?.(0, 0);
  }, [path]);
  return path;
}

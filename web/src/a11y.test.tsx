import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import { accuracy, resultPage, results, site, tryIt } from "./content";

// Serve /sample and /eval JSON from public/, like the dev server does.
beforeEach(() => {
  vi.stubGlobal("fetch", async (path: string) => {
    const body = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../public", path), "utf8");
    return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Render the app at a path (no reload: the app reads location.pathname). */
const at = (path: string) => {
  history.pushState(null, "", path);
  render(<App />);
};

const loaded = async () => {
  at("/");
  await screen.findByRole("heading", { name: accuracy.homeCard.title });
};

const openSample = async () => {
  await loaded();
  fireEvent.click(screen.getAllByRole("link", { name: tryIt.sample })[0]);
  await screen.findByRole("table", { name: /checked against the submittal/ });
};

test("the sample page (reached from the home page) has no axe violations", async () => {
  await openSample();
  expect(location.pathname).toBe("/sample");
  expect((await axe.run(document.body)).violations).toEqual([]);
}, 30_000);

test("the sample shows the review decision, the Monte Carlo chance and why no alternative was suggested", async () => {
  await openSample();
  expect(screen.getByText(results.copyLetter)).toBeTruthy();
  expect(screen.getByRole("link", { name: results.downloadLetter }).getAttribute("href")).toMatch(/^data:text\/markdown/);
  expect(screen.getByText(/chance the project milestone slips/)).toBeTruthy();
  expect(screen.getByRole("heading", { name: results.altNone })).toBeTruthy();
}, 30_000);

test("the accuracy page has no axe violations and its charts are titled as questions", async () => {
  at("/accuracy");
  // Two test sets (new held-out first, older set collapsed), each with its own "caught" chart.
  expect(await screen.findAllByRole("list", { name: /how many did each tool catch/ })).toHaveLength(2);
  expect(screen.getAllByText(/caught the most/).length).toBeGreaterThan(0);
  expect(screen.getByText(/not a fair test/)).toBeTruthy(); // the v3 replay is labelled as not held-out
  expect((await axe.run(document.body)).violations).toEqual([]);
}, 30_000);

test("home, sample and accuracy each have exactly one h1", async () => {
  await loaded();
  expect(screen.getAllByRole("heading", { level: 1 })[0].textContent).toContain(site.name);
  for (const path of ["/", "/sample", "/accuracy"]) {
    cleanup();
    at(path);
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1));
  }
});

test("every section has an accessible name", async () => {
  await loaded();
  const named = new Set(screen.queryAllByRole("region", { name: (name) => name.trim() !== "" }));
  const sections = [...document.querySelectorAll("section")];
  expect(sections.length).toBeGreaterThan(0);
  sections.forEach((s) => expect(named.has(s), `<section id="${s.id}"> needs an accessible name`).toBe(true));
});

test("no empty links, and every in-page link has a target", async () => {
  await loaded();
  document.querySelectorAll("a").forEach((a) => {
    const href = a.getAttribute("href")?.trim() ?? "";
    expect(href, a.outerHTML).not.toBe("");
    expect(href, a.outerHTML).not.toBe("#");
    if (href.startsWith("#")) expect(document.getElementById(href.slice(1)), `nothing has id="${href.slice(1)}"`).not.toBeNull();
  });
});

test("clicking a quote opens the PDF at its page, and Escape closes it", async () => {
  await openSample();
  fireEvent.click((await screen.findAllByRole("button", { name: /480Y\/277 V AC, 3 phase/ }))[0]);
  const panel = screen.getByRole("dialog");
  expect(panel.querySelector("iframe")!.getAttribute("src")).toMatch(/^\/sample\/submittal\.pdf#page=1/);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("/result shows the visitor's last run from this tab, or says there is none", async () => {
  at("/result");
  expect(await screen.findByText(new RegExp(resultPage.none.slice(0, 30)))).toBeTruthy();
  cleanup();
  const sample = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../public/sample/result.json"), "utf8"));
  sessionStorage.setItem("pramaan-last-result", JSON.stringify({ result: sample, docs: {} }));
  at("/result");
  expect(await screen.findByRole("table", { name: /checked against the submittal/ })).toBeTruthy();
  sessionStorage.clear();
});

test("a non-PDF file is refused before anything uploads", async () => {
  await loaded();
  const [spec, sub] = document.querySelectorAll<HTMLInputElement>('input[type="file"]');
  fireEvent.change(spec, { target: { files: [new File(["x"], "spec.pdf", { type: "application/pdf" })] } });
  fireEvent.change(sub, { target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] } });
  fireEvent.click(screen.getByRole("button", { name: tryIt.run }));
  expect((await screen.findByRole("alert")).textContent).toContain(tryIt.notPdf);
});

test("light is the default even when the system prefers dark; dark only via the toggle", async () => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("dark"), media: q, addEventListener() {}, removeEventListener() {} }));
  await loaded();
  expect(document.documentElement.dataset.theme).toBeUndefined();
  const toggle = screen.getByRole("button", { name: "Dark mode" });
  fireEvent.click(toggle);
  expect(document.documentElement.dataset.theme).toBe("dark");
  fireEvent.click(toggle);
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

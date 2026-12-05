// Import a user's own schedule into Pramaan's schedule.json shape (what core/risk.ts fromScheduleJson reads).
// Formats: CSV (one row per activity) and Microsoft Project XML (MSPDI). Primavera XER is not supported.
// Rules: nothing is defaulted silently. A missing start date, an unstated calendar, an unknown milestone, a loop or a
// dangling predecessor is an ISSUE with a reason; any "blocking" issue makes the import NOT_SURE (no risk numbers).
//
// CSV columns (header row, case-insensitive; order free):
//   id, duration (required) · name · predecessors · start_no_earlier_than (ISO date)
//   procured-item columns on the INSTALL activity's row: item_id, equipment_type, item_description, order_date, approval_date
//   predecessors: tokens separated by ";" or ",": "A10" (FS, lag 0) · "A20FS+5" · "A30 SS-2" · "B1FF+3 days" · "C2SF"
//                 (spaces inside a token are ignored, as in MS Project's Predecessors column)
//   duration / lag units: schedule days (the stated calendar's days); a trailing "d"/"days" is accepted, nothing else.
import { parseCsv } from "./leadtime.js";
import { makeCalendar, DAY_NAMES, type WorkingCalendarSpec } from "./calendar.js";
import { daysBetween, type RelType } from "./cpm.js";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { isIP } from "node:net";

export interface Issue { level: "blocking" | "warning"; code: string; message: string }
export interface ProjectHeader {
  name?: string;
  start_date?: string;                         // ISO; required (MSPDI: read from the file if absent)
  calendar?: "calendar_days" | "working_days"; // required for CSV; MSPDI: read from the file
  weekend?: string[] | number[];               // working_days only, e.g. ["Sat","Sun"]; required with working_days
  holidays?: string[];
  milestone_id?: string;                       // the date we protect; if absent and exactly one activity ends the network, that one
  it_load_mw?: number;
}
type Pred = { id: string; type: RelType; lag_days: number };
export interface ImportedActivity { id: string; name: string; duration_days: number; predecessors: Pred[]; start_no_earlier_than?: string }
export interface ImportedItem {
  item_id: string; equipment_type: string; description: string; ros_activity: string;
  order_date?: string; approval_date?: string; po_activity?: string; approval_activity?: string; fab_activity?: string;
  size?: { value: number; unit: string };
}
export interface ImportResult {
  status: "OK" | "NOT_SURE";
  schedule: {
    _label: string;
    project: { name: string; start_date: string; milestone_id: string; it_load_mw?: number; calendar: string; working_calendar?: WorkingCalendarSpec };
    activities: { id: string; name: string; duration_days: number; predecessors: { id: string; type: RelType; lag_days: number }[]; earliest_start_day?: number }[];
    procured_items: ImportedItem[];
  } | null;
  issues: Issue[];
  stats: { activities: number; links: number; format: string };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isIso = (s?: string) => !!s && ISO.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));

/** Duplicates, dangling predecessors, loops (the actual cycle), open ends. Pure; used by both importers. */
export function checkNetwork(acts: { id: string; predecessors: { id: string }[] }[]): Issue[] {
  const issues: Issue[] = [];
  const ids = new Set<string>();
  for (const a of acts) {
    if (ids.has(a.id)) issues.push({ level: "blocking", code: "DUPLICATE_ID", message: `activity id "${a.id}" appears more than once` });
    ids.add(a.id);
  }
  for (const a of acts) for (const p of a.predecessors)
    if (!ids.has(p.id)) issues.push({ level: "blocking", code: "DANGLING_PREDECESSOR", message: `activity "${a.id}" lists predecessor "${p.id}", which is not in the schedule` });
  // Loop: DFS with colours; report the first cycle found as a path.
  const succ = new Map<string, string[]>([...ids].map((i) => [i, []]));
  for (const a of acts) for (const p of a.predecessors) if (ids.has(p.id)) succ.get(p.id)!.push(a.id);
  const colour = new Map<string, number>(), stack: string[] = [];
  let loop: string[] | null = null;
  const dfs = (u: string): void => {
    colour.set(u, 1); stack.push(u);
    for (const v of succ.get(u)!) {
      if (loop) return;
      if (colour.get(v) === 1) { loop = [...stack.slice(stack.indexOf(v)), v]; return; }
      if (!colour.get(v)) dfs(v);
    }
    stack.pop(); colour.set(u, 2);
  };
  for (const i of ids) if (!colour.get(i) && !loop) dfs(i);
  if (loop) issues.push({ level: "blocking", code: "LOOP", message: `logic loop: ${(loop as string[]).join(" → ")}` });
  const starts = acts.filter((a) => a.predecessors.length === 0).map((a) => a.id);
  const ends = [...ids].filter((i) => succ.get(i)!.length === 0);
  if (starts.length > 1) issues.push({ level: "warning", code: "OPEN_START", message: `${starts.length} activities have no predecessor (${starts.slice(0, 8).join(", ")}${starts.length > 8 ? ", …" : ""}); each starts on day 0 unless constrained. Usually only the project-start milestone should.` });
  if (ends.length > 1) issues.push({ level: "warning", code: "OPEN_END", message: `${ends.length} activities have no successor (${ends.slice(0, 8).join(", ")}${ends.length > 8 ? ", …" : ""}); a late one moves nothing downstream, so its float is measured to the project end only.` });
  return issues;
}

/** "A20FS+5" → {id A20, FS, 5}. Units: schedule days only ("d"/"day(s)" accepted). */
export function parsePredToken(tok: string): Pred | { error: string } {
  const m = tok.match(/^(.+?)(FS|SS|FF|SF)([+-]\d+(?:\.\d+)?)?\s*(d|days?|[a-z]+)?$/i);
  if (!m) return /^[\w.\-/]+$/.test(tok) ? { id: tok, type: "FS", lag_days: 0 } : { error: `cannot read predecessor "${tok}"` };
  if (m[4] && !/^(d|days?)$/i.test(m[4])) return { error: `predecessor "${tok}": lag unit "${m[4]}" not supported (use schedule days)` };
  const lag = Number(m[3] ?? 0);
  if (!Number.isInteger(lag)) return { error: `predecessor "${tok}": lag ${lag} is not a whole number of days` };
  return { id: m[1], type: m[2].toUpperCase() as RelType, lag_days: lag };
}

function weekendNums(w: ProjectHeader["weekend"]): number[] | null {
  if (!w) return null;
  const out: number[] = [];
  for (const d of w) {
    const n = typeof d === "number" ? d : DAY_NAMES.findIndex((x) => x.toLowerCase() === String(d).slice(0, 3).toLowerCase());
    if (n < 0 || n > 6) return null;
    out.push(n);
  }
  return out;
}

/** Shared tail: header checks, calendar, milestone, network checks → ImportResult. */
function finish(format: string, h: ProjectHeader, acts: ImportedActivity[], items: ImportedItem[], issues: Issue[]): ImportResult {
  const block = (code: string, message: string) => issues.push({ level: "blocking", code, message });
  if (!isIso(h.start_date)) block("NO_START_DATE", h.start_date ? `project start_date "${h.start_date}" is not an ISO date (YYYY-MM-DD)` : "project start_date not given; we will not assume one");
  let wc: WorkingCalendarSpec | undefined;
  if (!h.calendar) block("CALENDAR_NOT_STATED", 'calendar not stated: say "calendar_days" (7-day week) or "working_days" with a weekend (e.g. ["Sat","Sun"]). Durations mean different things in each, so we do not guess.');
  else if (h.calendar === "working_days") {
    const w = weekendNums(h.weekend);
    if (!w) block("WEEKEND_NOT_STATED", 'working_days calendar needs an explicit weekend, e.g. ["Sat","Sun"] (or [] for none)');
    else wc = { weekend: w, holidays: h.holidays };
  }
  let cal: ReturnType<typeof makeCalendar> | undefined;
  if (isIso(h.start_date) && h.calendar && (h.calendar === "calendar_days" || wc)) {
    try { cal = makeCalendar(h.start_date!, wc); } catch (e) { block("BAD_CALENDAR", (e as Error).message); }
  }
  issues.push(...checkNetwork(acts));
  const ids = new Set(acts.map((a) => a.id));
  let milestone = h.milestone_id;
  if (milestone && !ids.has(milestone)) block("UNKNOWN_MILESTONE", `milestone_id "${milestone}" is not an activity in the schedule`);
  if (!milestone) {
    const hasSucc = new Set(acts.flatMap((a) => a.predecessors.map((p) => p.id)));
    const ends = acts.filter((a) => !hasSucc.has(a.id));
    if (ends.length === 1) { milestone = ends[0].id; issues.push({ level: "warning", code: "MILESTONE_INFERRED", message: `milestone_id not given; using the only activity that ends the network: "${milestone}" (${ends[0].name})` }); }
    else block("MILESTONE_NOT_STATED", `milestone_id not given and ${ends.length} activities end the network; say which date to protect`);
  }
  for (const it of items) {
    if (!ids.has(it.ros_activity)) block("ITEM_ACTIVITY_UNKNOWN", `procured item ${it.item_id}: install activity "${it.ros_activity}" not in the schedule`);
    for (const k of ["order_date", "approval_date"] as const) if (it[k] !== undefined && !isIso(it[k])) block("BAD_ITEM_DATE", `procured item ${it.item_id}: ${k} "${it[k]}" is not an ISO date`);
    if (!it.order_date && !it.approval_date && !it.fab_activity) issues.push({ level: "warning", code: "ITEM_NO_CLOCK_DATE", message: `procured item ${it.item_id}: no order_date or approval_date, so its arrival cannot be computed (risk NOT_SURE; the need date and breaking point are still given)` });
  }
  if (!items.length) issues.push({ level: "warning", code: "NO_PROCURED_ITEMS", message: "no procured items marked (item_id column, or pass procured_items); CPM runs, but there is nothing to assess" });
  const status = issues.some((i) => i.level === "blocking") ? "NOT_SURE" : "OK";
  const stats = { activities: acts.length, links: acts.reduce((s, a) => s + a.predecessors.length, 0), format };
  if (status !== "OK" || !cal) return { status: "NOT_SURE", schedule: null, issues, stats };
  return {
    status, issues, stats,
    schedule: {
      _label: `USER SCHEDULE imported from ${format}`,
      project: { name: h.name ?? `Imported schedule (${format})`, start_date: h.start_date!, milestone_id: milestone!, it_load_mw: h.it_load_mw, calendar: cal.describe, ...(wc ? { working_calendar: wc } : {}) },
      activities: acts.map((a) => ({
        id: a.id, name: a.name, duration_days: a.duration_days, predecessors: a.predecessors,
        ...(a.start_no_earlier_than ? { earliest_start_day: cal!.toOffsetCeil(a.start_no_earlier_than) } : {}),
      })),
      procured_items: items,
    },
  };
}

// ---------- CSV ----------

export function importCsv(text: string, h: ProjectHeader, extraItems: ImportedItem[] = []): ImportResult {
  const issues: Issue[] = [];
  const rows = parseCsv(text.replace(/^﻿/, "")).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 2) return finish("CSV", h, [], [], [{ level: "blocking", code: "EMPTY", message: "CSV has no data rows" }]);
  const head = rows[0].map((c) => c.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const col = (...names: string[]) => head.findIndex((c) => names.includes(c));
  const c = {
    id: col("id", "activity_id", "task_id"), name: col("name", "activity_name", "task_name", "description"),
    dur: col("duration", "duration_days", "original_duration"), preds: col("predecessors", "predecessor", "preds"),
    snet: col("start_no_earlier_than", "snet"), item: col("item_id", "procured_item"), etype: col("equipment_type"),
    idesc: col("item_description"), order: col("order_date", "po_date"), appr: col("approval_date", "release_date"),
  };
  if (c.id < 0 || c.dur < 0) return finish("CSV", h, [], [], [{ level: "blocking", code: "MISSING_COLUMNS", message: `CSV needs "id" and "duration" columns; found: ${head.join(", ")}` }]);
  const acts: ImportedActivity[] = [], items: ImportedItem[] = [];
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  for (const [n, r] of rows.slice(1).entries()) {
    const line = n + 2, id = get(r, c.id);
    if (!id) { issues.push({ level: "blocking", code: "MISSING_ID", message: `row ${line}: empty id` }); continue; }
    const rawDur = get(r, c.dur), dm = rawDur.match(/^(\d+(?:\.\d+)?)\s*(d|days?)?$/i);
    let dur = 0;
    if (!dm) issues.push({ level: "blocking", code: "BAD_DURATION", message: `row ${line} (${id}): duration "${rawDur}" is not a number of schedule days` });
    else {
      dur = Number(dm[1]);
      if (!Number.isInteger(dur)) { issues.push({ level: "warning", code: "DURATION_ROUNDED", message: `row ${line} (${id}): duration ${dur} rounded UP to ${Math.ceil(dur)} days (CPM runs in whole days; up is the conservative side)` }); dur = Math.ceil(dur); }
    }
    const preds: Pred[] = [];
    for (const tok of get(r, c.preds).split(/[;,]/).map((t) => t.replace(/\s+/g, "")).filter(Boolean)) {
      const p = parsePredToken(tok);
      if ("error" in p) issues.push({ level: "blocking", code: "BAD_PREDECESSOR", message: `row ${line} (${id}): ${p.error}` }); else preds.push(p);
    }
    const snet = get(r, c.snet);
    if (snet && !isIso(snet)) issues.push({ level: "blocking", code: "BAD_DATE", message: `row ${line} (${id}): start_no_earlier_than "${snet}" is not an ISO date` });
    acts.push({ id, name: get(r, c.name) || id, duration_days: dur, predecessors: preds, ...(snet && isIso(snet) ? { start_no_earlier_than: snet } : {}) });
    const item = get(r, c.item);
    if (item) items.push({
      item_id: item, ros_activity: id, equipment_type: get(r, c.etype), description: get(r, c.idesc) || get(r, c.name),
      ...(get(r, c.order) ? { order_date: get(r, c.order) } : {}), ...(get(r, c.appr) ? { approval_date: get(r, c.appr) } : {}),
    });
  }
  return finish("CSV", h, acts, [...items, ...extraItems], issues);
}

// ---------- MS Project XML (MSPDI) ----------
// ponytail: regex over the element tree, not a full XML parser. MSPDI is machine-written and flat enough (Task,
// PredecessorLink, Calendar/WeekDay); a hand-edited file with CDATA or namespaced children would need a real parser.

const tagAll = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]);
const tag1 = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim();
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
/** ISO-8601 duration "PT16H0M0S" (MS Project writes hours/minutes) → minutes. */
const isoMinutes = (d?: string) => { const m = d?.match(/^-?P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/); return m ? (d!.startsWith("-") ? -1 : 1) * ((+(m[1] ?? 0)) * 1440 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) + (+(m[4] ?? 0)) / 60) : NaN; };
const LINK_TYPE: Record<string, RelType> = { "0": "FF", "1": "FS", "2": "SF", "3": "SS" };
const ELAPSED = new Set(["4", "6", "8", "10", "12", "36", "38", "40", "42", "44"]); // MSPDI DurationFormat / LagFormat "e…" codes

export function importMspdi(xml: string, hIn: ProjectHeader = {}, items: ImportedItem[] = []): ImportResult {
  const issues: Issue[] = [];
  const warn = (code: string, message: string) => issues.push({ level: "warning", code, message });
  const block = (code: string, message: string) => issues.push({ level: "blocking", code, message });
  if (!/<Project[\s>]/.test(xml) || !/<Tasks>/.test(xml)) return finish("MSPDI", hIn, [], [], [{ level: "blocking", code: "NOT_MSPDI", message: "not a Microsoft Project XML (MSPDI) file: no <Project> / <Tasks>" }]);
  const projHead = xml.slice(0, xml.search(/<(Calendars|Tasks)>/));
  const minPerDay = Number(tag1(projHead, "MinutesPerDay") ?? 480);
  const h: ProjectHeader = { ...hIn };
  h.name ??= tag1(projHead, "Title") ?? tag1(projHead, "Name");
  const fileStart = tag1(projHead, "StartDate")?.slice(0, 10);
  if (!h.start_date && fileStart) h.start_date = fileStart;
  // Project calendar → calendar_days (all 7 days worked) or working_days (weekend = non-working weekdays).
  if (!h.calendar) {
    const uid = tag1(projHead, "CalendarUID");
    const cal = tagAll(xml, "Calendar").find((c) => tag1(c, "UID") === uid);
    if (!cal) block("CALENDAR_NOT_FOUND", `project calendar UID ${uid ?? "?"} not found in the file; state calendar explicitly`);
    else {
      if (tag1(cal, "IsBaseCalendar") === "0") warn("CALENDAR_DERIVED", "project calendar is derived from a base calendar; only its own week/exceptions are read");
      const weekend: number[] = [], seen = new Set<number>();
      for (const wd of tagAll(cal, "WeekDay")) {
        const t = Number(tag1(wd, "DayType")); // 1 = Sunday … 7 = Saturday; 0 = exception (older files)
        if (t < 1 || t > 7) continue;
        seen.add(t - 1);
        if (tag1(wd, "DayWorking") === "0") weekend.push(t - 1);
      }
      const unseen = [0, 1, 2, 3, 4, 5, 6].filter((d) => !seen.has(d));
      if (unseen.length) {
        // MS Project omits weekdays that follow its default (Mon–Fri working, Sat/Sun not); we apply that documented default and say so.
        weekend.push(...unseen.filter((d) => d === 0 || d === 6));
        warn("CALENDAR_DEFAULT_DAYS", `calendar does not list ${unseen.map((d) => DAY_NAMES[d]).join(", ")}; MS Project's default week (Mon–Fri working) applied to those days`);
      }
      const holidays: string[] = [];
      for (const ex of tagAll(cal, "Exception")) {
        if (tag1(ex, "DayWorking") !== "0") { warn("CALENDAR_EXCEPTION_WORKING", `calendar exception "${tag1(ex, "Name") ?? ""}" adds working time; ignored`); continue; }
        const from = tag1(ex, "FromDate")?.slice(0, 10), to = tag1(ex, "ToDate")?.slice(0, 10);
        if (!from || !to) continue;
        for (let d = from, n = 0; d <= to && n < 3700; d = new Date(Date.parse(d + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10), n++) holidays.push(d);
      }
      if (tagAll(cal, "WorkWeek").length) warn("CALENDAR_WORKWEEKS", "calendar has alternate work weeks; only the default week is used");
      if (weekend.length === 0 && !holidays.length) h.calendar = "calendar_days";
      else { h.calendar = "working_days"; h.weekend = weekend; h.holidays = holidays; }
    }
  }
  const days = (min: number, elapsed: boolean) => (elapsed ? min / 1440 : min / minPerDay);
  const working = h.calendar === "working_days";
  const tasks = tagAll(xml, "Task");
  const byUid = new Map<string, { id: string; summary: boolean; name: string }>();
  for (const t of tasks) {
    const uid = tag1(t, "UID")!;
    byUid.set(uid, { id: tag1(t, "ID") ?? uid, summary: tag1(t, "Summary") === "1", name: unesc(tag1(t, "Name") ?? "") });
  }
  const acts: ImportedActivity[] = [];
  let progress = 0;
  for (const t of tasks) {
    const uid = tag1(t, "UID")!, me = byUid.get(uid)!;
    if (uid === "0" || tag1(t, "IsNull") === "1") continue;               // project summary row / blank row
    const links = tagAll(t, "PredecessorLink");
    if (me.summary) {
      if (links.length) block("SUMMARY_LINK", `summary task ${me.id} "${me.name}" has predecessor links; move them to detail tasks (summary logic is not CPM-defined)`);
      continue;
    }
    if (Number(tag1(t, "PercentComplete") ?? 0) > 0 || tag1(t, "ActualStart")) progress++;
    const durFmt = tag1(t, "DurationFormat") ?? "7";
    let dur = days(isoMinutes(tag1(t, "Duration")), ELAPSED.has(durFmt));
    if (!Number.isFinite(dur)) { block("BAD_DURATION", `task ${me.id} "${me.name}": duration "${tag1(t, "Duration")}" unreadable`); dur = 0; }
    if (ELAPSED.has(durFmt) && working) block("ELAPSED_DURATION", `task ${me.id} "${me.name}" has an elapsed duration (calendar time) in a working-day schedule; we cannot express it exactly`);
    if (Math.abs(dur - Math.round(dur)) > 1e-6) { warn("DURATION_ROUNDED", `task ${me.id} "${me.name}": ${dur.toFixed(2)} days rounded UP to ${Math.ceil(dur)}`); dur = Math.ceil(dur - 1e-6); }
    else dur = Math.round(dur);
    const preds: Pred[] = [];
    for (const l of links) {
      const p = byUid.get(tag1(l, "PredecessorUID") ?? "");
      const type = LINK_TYPE[tag1(l, "Type") ?? "1"];
      if (!p) { block("DANGLING_PREDECESSOR", `task ${me.id} "${me.name}": predecessor UID ${tag1(l, "PredecessorUID")} not in the file`); continue; }
      if (p.summary) { block("SUMMARY_LINK", `task ${me.id} "${me.name}" depends on summary task ${p.id} "${p.name}"; link detail tasks instead`); continue; }
      if (!type) { block("BAD_LINK_TYPE", `task ${me.id}: link type ${tag1(l, "Type")} unknown`); continue; }
      const lagFmt = tag1(l, "LagFormat") ?? "7", tenths = Number(tag1(l, "LinkLag") ?? 0);
      if (lagFmt === "19" || lagFmt === "20" || lagFmt === "51" || lagFmt === "52") { block("PERCENT_LAG", `task ${me.id}: percentage lag on the link from ${p.id} is not supported`); continue; }
      if (ELAPSED.has(lagFmt) && working && tenths) block("ELAPSED_LAG", `task ${me.id}: elapsed-time lag from ${p.id} in a working-day schedule cannot be expressed exactly`);
      let lag = days(tenths / 10, ELAPSED.has(lagFmt));
      if (Math.abs(lag - Math.round(lag)) > 1e-6) { warn("LAG_ROUNDED", `task ${me.id}: lag ${lag.toFixed(2)} d from ${p.id} rounded up`); lag = Math.ceil(lag); }
      preds.push({ id: p.id, type, lag_days: Math.round(lag) });
    }
    const ct = tag1(t, "ConstraintType") ?? "0", cd = tag1(t, "ConstraintDate")?.slice(0, 10);
    let snet: string | undefined;
    if (ct === "4" && cd) snet = cd;                                       // Start No Earlier Than
    else if (ct !== "0" && ct !== "1") warn("CONSTRAINT_IGNORED", `task ${me.id} "${me.name}": constraint type ${ct}${cd ? ` (${cd})` : ""} ignored (only As-Soon-As-Possible and Start-No-Earlier-Than are modelled)`);
    acts.push({ id: me.id, name: me.name, duration_days: dur, predecessors: preds, ...(snet ? { start_no_earlier_than: snet } : {}) });
  }
  if (progress) warn("PROGRESS_IGNORED", `${progress} task(s) have progress (actual dates / % complete); this import schedules the plan from the project start and ignores progress`);
  if (fileStart && h.start_date && daysBetween(fileStart, h.start_date) !== 0) warn("START_OVERRIDDEN", `start_date ${h.start_date} given; the file says ${fileStart}`);
  return finish("MSPDI", h, acts, items, issues);
}

// ---------- one entry point for the MCP tool / API: user schedule (inline JSON, CSV or MSPDI) or the fictional sample ----------

export interface ScheduleInput {
  schedule?: unknown;                                                       // Pramaan schedule.json shape (already structured)
  schedule_file?: { format: "csv" | "mspdi"; text?: string; url?: string }; // the user's export
  project?: ProjectHeader;
  procured_items?: ImportedItem[];
}
export interface ScheduleInfo { source: "user_json" | "user_csv" | "user_mspdi" | "sample_fictional"; label: string; status: "OK" | "NOT_SURE"; issues: Issue[]; stats?: ImportResult["stats"] }

/** → the schedule to assess (null when the import is NOT_SURE) + what was used. No schedule given → the FICTIONAL sample, said loudly. */
export async function resolveSchedule(i: ScheduleInput): Promise<{ schedule: unknown | null; info: ScheduleInfo }> {
  if (i.schedule_file) {
    const text = i.schedule_file.text ?? (i.schedule_file.url ? await fetchText(i.schedule_file.url) : undefined);
    if (!text) return { schedule: null, info: { source: i.schedule_file.format === "csv" ? "user_csv" : "user_mspdi", label: "user schedule", status: "NOT_SURE", issues: [{ level: "blocking", code: "NO_FILE", message: "schedule_file needs text or url" }] } };
    const r = i.schedule_file.format === "csv" ? importCsv(text, i.project ?? {}, i.procured_items) : importMspdi(text, i.project ?? {}, i.procured_items);
    return { schedule: r.schedule, info: { source: i.schedule_file.format === "csv" ? "user_csv" : "user_mspdi", label: r.schedule?._label ?? "user schedule (not usable)", status: r.status, issues: r.issues, stats: r.stats } };
  }
  if (i.schedule) return { schedule: i.schedule, info: { source: "user_json", label: (i.schedule as { _label?: string })._label ?? "user schedule (JSON)", status: "OK", issues: [] } };
  // Read lazily, the same way api/run.ts and core/leadtime.ts read data files (works on Vercel and in the mcp/ bundle if copied there).
  const kestrel = JSON.parse(readFileSync(new URL("../data/schedule.json", import.meta.url), "utf8"));
  return { schedule: kestrel, info: { source: "sample_fictional", status: "OK", issues: [],
    label: "NO SCHEDULE GIVEN: used Pramaan's FICTIONAL sample 'Project Kestrel' (60 MW data hall). Its dates and durations are illustrative, not a real project; pass your own schedule for real answers." } };
}

// ponytail: same private-host guard as core/pdf.ts (not exported there; that file belongs to another module).
async function fetchText(url: string): Promise<string> {
  if (!/^https?:\/\//i.test(url)) {
    if (process.env.VERCEL) throw new Error("Local file paths are not allowed here; pass an https URL or the file text.");
    return readFile(url, "utf8");
  }
  const h = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || (isIP(h) === 4 && /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) || (isIP(h) === 6 && /^(::1$|fc|fd|fe80|::ffff:)/.test(h)))
    throw new Error(`Refusing to fetch from a private/local address: ${h}`);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: "follow" });
  if (!res.ok) throw new Error(`schedule download failed: HTTP ${res.status}`);
  const t = await res.text();
  if (t.length > 5_000_000) throw new Error("schedule file is over 5 MB");
  return t;
}

// Critical Path Method (CPM): exact forward/backward pass over an activity network.
// Units: integer day offsets from the project start (day 0). An activity with ES=3, dur=2 occupies
// days 3 and 4 and finishes at offset EF=5 (exclusive). Dates: start = start_date + ES, last working day = start_date + EF − 1.
// Offsets are "schedule days": calendar days by default; core/calendar.ts maps them to dates for a working-day calendar.
// Relations: FS / SS / FF / SF with integer lag (can be negative = lead). Activities are contiguous (no splitting), the
// default in Primavera/MS Project; "interruptible" scheduling (Mosaic Model 2, Hendrickson eq. 10.13-10.15) is not modelled.

export type RelType = "FS" | "SS" | "FF" | "SF";
export interface Pred { id: string; type?: RelType; lag?: number }
export interface Activity {
  id: string;
  duration: number;            // calendar days, integer ≥ 0 (0 = milestone)
  preds?: (string | Pred)[];   // string = FS with lag 0
  earliest_start?: number;     // "start no earlier than" offset, e.g. material arrival gating the start
}
export interface Scheduled { id: string; duration: number; ES: number; EF: number; LS: number; LF: number; total_float: number; free_float: number; critical: boolean }
export interface CpmResult { finish: number; acts: Record<string, Scheduled>; order: string[]; critical_paths: string[][] }

type Edge = { from: string; to: string; type: RelType; lag: number };

export function cpm(activities: Activity[]): CpmResult {
  const byId = new Map<string, Activity>();
  for (const a of activities) {
    if (byId.has(a.id)) throw new Error(`duplicate activity id "${a.id}"`);
    if (!Number.isInteger(a.duration) || a.duration < 0) throw new Error(`activity "${a.id}": duration must be an integer ≥ 0 days (got ${a.duration})`);
    byId.set(a.id, a);
  }
  const edges: Edge[] = [];
  for (const a of activities) for (const p of a.preds ?? []) {
    const e = typeof p === "string" ? { id: p } : p;
    const type = (e.type ?? "FS") as RelType;
    if (!["FS", "SS", "FF", "SF"].includes(type)) throw new Error(`activity "${a.id}": relation ${type} not supported (FS/SS/FF/SF only)`);
    if (!byId.has(e.id)) throw new Error(`activity "${a.id}" has unknown predecessor "${e.id}"`);
    edges.push({ from: e.id, to: a.id, type, lag: e.lag ?? 0 });
  }
  const out = new Map<string, Edge[]>(activities.map((a) => [a.id, []]));
  const inn = new Map<string, Edge[]>(activities.map((a) => [a.id, []]));
  for (const e of edges) { out.get(e.from)!.push(e); inn.get(e.to)!.push(e); }

  // Kahn topological sort; leftovers ⇒ cycle.
  const indeg = new Map(activities.map((a) => [a.id, inn.get(a.id)!.length]));
  const queue = activities.filter((a) => indeg.get(a.id) === 0).map((a) => a.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const e of out.get(id)!) { indeg.set(e.to, indeg.get(e.to)! - 1); if (indeg.get(e.to) === 0) queue.push(e.to); }
  }
  if (order.length !== activities.length) {
    const stuck = activities.filter((a) => !order.includes(a.id)).map((a) => a.id);
    throw new Error(`schedule has a cycle among: ${stuck.join(", ")}`);
  }

  const dur = (id: string) => byId.get(id)!.duration;
  const ES = new Map<string, number>(), EF = new Map<string, number>(), LS = new Map<string, number>(), LF = new Map<string, number>();
  // Forward pass: earliest start satisfying every incoming relation (and day 0, and any start-no-earlier-than).
  for (const id of order) {
    let es = Math.max(0, byId.get(id)!.earliest_start ?? 0);
    for (const e of inn.get(id)!) {
      if (e.type === "FS") es = Math.max(es, EF.get(e.from)! + e.lag);
      if (e.type === "SS") es = Math.max(es, ES.get(e.from)! + e.lag);
      if (e.type === "FF") es = Math.max(es, EF.get(e.from)! + e.lag - dur(id));
      if (e.type === "SF") es = Math.max(es, ES.get(e.from)! + e.lag - dur(id));
    }
    ES.set(id, es); EF.set(id, es + dur(id));
  }
  const finish = Math.max(0, ...EF.values());
  // Backward pass: latest finish not delaying any successor or the project finish.
  for (const id of [...order].reverse()) {
    let lf = finish;
    for (const e of out.get(id)!) {
      if (e.type === "FS") lf = Math.min(lf, LS.get(e.to)! - e.lag);
      if (e.type === "SS") lf = Math.min(lf, LS.get(e.to)! - e.lag + dur(id));
      if (e.type === "FF") lf = Math.min(lf, LF.get(e.to)! - e.lag);
      if (e.type === "SF") lf = Math.min(lf, LF.get(e.to)! - e.lag + dur(id));
    }
    LF.set(id, lf); LS.set(id, lf - dur(id));
  }
  // Slack on one relation = how far `from` can slip before it pushes `to` (at early dates).
  const relSlack = (e: Edge) =>
    e.type === "FS" ? ES.get(e.to)! - e.lag - EF.get(e.from)!
    : e.type === "SS" ? ES.get(e.to)! - e.lag - ES.get(e.from)!
    : e.type === "FF" ? EF.get(e.to)! - e.lag - EF.get(e.from)!
    : EF.get(e.to)! - e.lag - ES.get(e.from)!; // SF

  const acts: Record<string, Scheduled> = {};
  for (const id of order) {
    const tf = LS.get(id)! - ES.get(id)!;
    const ff = Math.min(finish - EF.get(id)!, ...out.get(id)!.map(relSlack));
    acts[id] = { id, duration: dur(id), ES: ES.get(id)!, EF: EF.get(id)!, LS: LS.get(id)!, LF: LF.get(id)!, total_float: tf, free_float: ff, critical: tf === 0 };
  }

  // Critical paths: chains of zero-float activities linked by zero-slack ("driving") relations, start → finish.
  // ponytail: enumerates every path; capped at 20 (networks with many parallel ties would otherwise explode).
  const paths: string[][] = [];
  const walk = (id: string, path: string[]) => {
    if (paths.length >= 20) return;
    const next = out.get(id)!.filter((e) => acts[e.to].critical && relSlack(e) === 0);
    if (!next.length) { if (acts[id].EF === finish) paths.push(path); return; }
    for (const e of next) walk(e.to, [...path, e.to]);
  };
  for (const id of order) {
    const a = acts[id];
    if (a.critical && !inn.get(id)!.some((e) => acts[e.from].critical && relSlack(e) === 0)) walk(id, [id]);
  }
  return { finish, acts, order, critical_paths: paths };
}

/** ISO date helpers (UTC, no timezone drift). */
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (fromIso: string, toIso: string) => Math.round((Date.parse(toIso + "T00:00:00Z") - Date.parse(fromIso + "T00:00:00Z")) / 86_400_000);

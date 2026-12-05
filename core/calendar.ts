// Schedule calendar: maps CPM offsets (integer "schedule days" from the project start) to ISO dates and back.
//   calendar days : offset N = start + N days (7-day week, no holidays). The default for data/schedule.json.
//   working days  : offset N = the N-th working day counted from the start (0-based), skipping the stated weekend
//                   days and holidays. The start date itself must be a working day.
// Lead times are always CALENDAR time (weeks from a supplier), so risk.ts converts "arrives on date D" into the
// schedule offset of the first working day on/after D (`toOffsetCeil`): gear that lands on a Saturday is usable Monday.
import { addDays, daysBetween } from "./cpm.js";

export interface WorkingCalendarSpec {
  weekend: number[];      // non-working weekdays, 0 = Sunday … 6 = Saturday (e.g. [0, 6] for a Mon–Fri week)
  holidays?: string[];    // ISO dates that are not worked
}
export interface Calendar {
  kind: "calendar_days" | "working_days";
  describe: string;
  toDate(offset: number): string;            // date on which schedule day `offset` falls (start of that day)
  toOffsetCeil(iso: string): number;         // first schedule day whose date is ≥ iso
}

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekday = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();

export function makeCalendar(start: string, spec?: WorkingCalendarSpec): Calendar {
  if (!spec) return { kind: "calendar_days", describe: "calendar days (7-day week, no holidays)", toDate: (n) => addDays(start, n), toOffsetCeil: (d) => daysBetween(start, d) };
  const off = new Set(spec.weekend);
  if (off.size >= 7 || spec.weekend.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new Error("working calendar: weekend must list 0–6 weekday numbers (0 = Sunday) and leave at least one working day");
  const hol = new Set(spec.holidays ?? []);
  const works = (iso: string) => !off.has(weekday(iso)) && !hol.has(iso);
  if (!works(start)) throw new Error(`working calendar: project start ${start} (${DAY_NAMES[weekday(start)]}) is not a working day`);
  // ponytail: linear walk with a growing cache; fine for multi-year schedules (~1k working days). Binary-search a prefix table if it ever matters.
  const days: string[] = [start];
  const grow = (n: number) => { while (days.length <= n) { let d = addDays(days[days.length - 1], 1); while (!works(d)) d = addDays(d, 1); days.push(d); } };
  return {
    kind: "working_days",
    describe: `working days (non-working: ${spec.weekend.map((d) => DAY_NAMES[d]).join(", ") || "none"}${hol.size ? `; ${hol.size} holiday(s)` : ""})`,
    toDate(n) {
      if (n < 0) { let d = start, k = 0; while (k > n) { d = addDays(d, -1); if (works(d)) k--; } return d; }
      grow(n); return days[n];
    },
    toOffsetCeil(iso) {
      if (iso <= start) { let d = start, k = 0; while (d > iso) { d = addDays(d, -1); if (works(d)) { if (d < iso) break; k--; } } return k; }
      let n = 0; while (true) { grow(n); if (days[n] >= iso) return n; n++; }
    },
  };
}

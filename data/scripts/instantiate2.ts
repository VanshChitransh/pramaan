// test2 (held-out set 2): freeze one concrete "project" instantiation of each NEW owner spec.
//   npx tsx data/scripts/instantiate2.ts
// Input : data/cases2/src/<spec>.txt  (pdftotext -layout of the ORIGINAL PDF in data/specs, runs of spaces collapsed)
// Output: data/cases2/src/instantiated/<ID>.txt  (build-cases2.ts typesets it)
// Same rules as instantiate.ts: every edit is a blank fill / bracket choice / deletion of an unused optional paragraph,
// plus an appended PROJECT SCHEDULE page holding the "as indicated" values. Each edit must match or the script throws.
// UFGS_263623_A.txt is NOT produced here: it is a hand-typed excerpt of UFGS 26 36 23 Part 2 (see SOURCES.md, test2).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../cases2/src");
const OUT = join(SRC, "instantiated");

type Edit = { rep: string; to: string; all?: boolean } | { tail: string; to: string };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flex = (s: string) => esc(s.trim()).replace(/\s+/g, "\\s+");

function apply(text: string, edits: Edit[], id: string): string {
  for (const e of edits) {
    if ("rep" in e) {
      const re = new RegExp(flex(e.rep), e.all ? "g" : "");
      if (!re.test(text)) throw new Error(`[${id}] not found: ${e.rep}`);
      re.lastIndex = 0;
      text = text.replace(re, e.to);
    } else {
      const i = text.search(new RegExp(flex(e.tail)));
      if (i < 0) throw new Error(`[${id}] tail not found: ${e.tail}`);
      text = text.slice(0, i) + e.to;
    }
  }
  const left = text.match(/\[[^\]\n]{0,80}\]/g) ?? [];
  if (left.length) console.warn(`[${id}] brackets left (check):`, left.slice(0, 8));
  return text;
}

const HEAD = (t: string) => `\f${t}\n (Added for this test instantiation: the values this section says are "indicated" or left blank.)\n\n`;
const PART3 = "PART 3 - EXECUTION\n\n (PART 3 is not reproduced in this test instantiation; it contains installation and\n field-testing requirements only, no product requirements.)\n";

interface Inst { id: string; src: string; edits: Edit[]; schedule: string }
const INSTANCES: Inst[] = [
  {
    id: "UKY_263213_A", src: "UKY_263213_generators.txt",
    edits: [
      { rep: "standby generator set(s) shall be rated continuous standby (defined as continuous for the duration of any power outage) Volts, phase, wire, power factor, kW, kVA, amperes at 3300 feet altitude",
        to: "The standby generator set shall be rated continuous standby (defined as continuous for\n     the duration of any power outage) 277/480 Volts, 3 phase, 4 wire, 0.8 power\n     factor, 500 kW, 625 kVA, 752 amperes at 3300 feet altitude" },
      { rep: "starting motor loads of kVA inrush, with a maximum voltage dip of %.", to: "starting motor loads of 1500 kVA inrush, with a\n           maximum voltage dip of 30%." },
      { rep: "The cubic-inch-displacement engine shall deliver a minimum of hp at a governed", to: "The 980 cubic-inch-displacement engine shall deliver a minimum of 750 hp at a governed" },
      { rep: "6.2 -Volt positive", to: "6.2 24-Volt positive" },
      { rep: "elements for (normal/heavy) duty", to: "elements for heavy duty" },
      { rep: "diesel, cylinders,", to: "diesel, 6 cylinders," },
      { rep: "in (105 °F/125 °F) ambient", to: "in 125 °F ambient" },
      { rep: "Block heater, - Watt (select size as required), 120 or 208/240 Volt AC.", to: "Block heater, 4000-Watt, 208/240 Volt AC." },
      { rep: "Line circuit breaker of - amperes - poles.", to: "Line circuit breaker of 800 amperes 3 poles." },
      { rep: "(Note: Add to or delete from this list.)", to: "", all: true },
    ],
    schedule: HEAD("PROJECT GENERATOR SCHEDULE") +
      " Project: Pramaan Test Project - Science Building 4 (fictional)\n Tag: GEN-1, standby (emergency and legally required standby loads)\n" +
      " Rating: 500 kW / 625 kVA standby, 0.8 PF, 277/480 V, 3 phase, 4 wire, 60 Hz (see Article 5)\n" +
      " Installation: outdoor, on grade, in manufacturer's weather-protective sound-attenuated enclosure\n" +
      " Site: 980 ft elevation; design summer ambient 104 F (40 C)\n Fuel: No. 2 diesel, sub-base tank per 11.5\n",
  },
  {
    id: "NU_263213_A", src: "NU_263213_generators.txt",
    edits: [
      { rep: "PROJECT NAME ____________ FOR: ___________", to: "PROJECT NAME Pramaan Test Project - Lab Annex 7 (fictional) FOR: Facilities", all: true },
      { rep: "JOB # ________ ISSUED", to: "JOB # PT-2026-07 ISSUED", all: true },
      { rep: "outdoor, [all projects unless variance approved in writing by the Chief Electrician] engine-generator", to: "outdoor, engine-generator" },
      { rep: "A. (Delete This Paragraph If Not Required) [Interruption of Existing Electrical Service: Do not interrupt", to: "A. Interruption of Existing Electrical Service: Do not interrupt" },
      { rep: "5. Comply with NFPA 70E.]", to: "5. Comply with NFPA 70E." },
      { rep: "12. If required by Project: [UPS load: ___% of connected].", to: "" },
      { rep: "4. Weather-cap on outlet. (Delete For Indoor Units)", to: "4. Weather-cap on outlet." },
      { rep: "K. Starting System: [up to and including 250 kW] 12-V electric, with negative ground; [greater than 250 KW] 24-V electric, with negative ground.", to: "K. Starting System: 24-V electric, with negative ground." },
      { rep: "3. Dual cranking motors. [For Units > 1000 KW]", to: "" },
      { rep: "sealed lead acid type. [No Wet Cell Or NiCad]", to: "sealed lead acid type. No Wet Cell Or NiCad." },
      { rep: "6. Battery bank for each cranking motor. [For Units > 1000 KW]", to: "" },
      { rep: "City of [Chicago] [Evanston]", to: "City of Evanston" },
      { rep: "suitable for [indoor] [outdoor] use.", to: "suitable for outdoor use." },
      { rep: "8. [Vandal-resistant fill cap]. Outdoor units only", to: "8. Vandal-resistant fill cap." },
      { rep: "wall mounted, [in weatherproof enclosure,] (select for outdoor units) unless", to: "wall mounted, in weatherproof enclosure, unless" },
      { rep: "output circuit breakers: [insert number]", to: "output circuit breakers: One" },
      { rep: "B. Generator Circuit Breaker: [Molded Case, up to and including 400 A] [Insulated-case, above 400 A], electronic-trip type;", to: "B. Generator Circuit Breaker: Insulated-case, 800 A, electronic-trip type;" },
      { rep: "capability of [insert number] sKVA", to: "capability of 1500 sKVA" },
      { tail: "PART 3 - EXECUTION", to: PART3 },
    ],
    schedule: HEAD("PROJECT GENERATOR SCHEDULE") +
      " Tag: EG-1, Level 1 emergency\n Rating: 500 kW / 625 kVA standby, 0.8 PF, 277/480 V, 3 phase, 4 wire, 60 Hz\n" +
      " Installation: outdoor, weather-protective sound-attenuated enclosure, skid base tank per 2.4.B\n",
  },
  {
    id: "UDel_263600_A", src: "UDel_263600_transfer_switches.txt", edits: [],
    schedule: HEAD("PROJECT TRANSFER SWITCH SCHEDULE") +
      " Project: Pramaan Test Project - Science Building 4 (fictional)\n" +
      " Tag: ATS-EL1 (legally required standby; elevators and smoke control fans)\n" +
      " Rating: 600 A, 480Y/277 V, 3 phase, 4 wire, 60 Hz; 3 switched poles, solid neutral\n" +
      " Transition: open transition; in-phase transfer is indicated (elevator motor loads)\n" +
      " Signal before transfer contacts: required (serves elevators, per 2.2.C.3)\n" +
      " Bypass/isolation: REQUIRED - provide a bypass/isolation transfer switch per paragraph L\n" +
      " Location: indoor electrical room, clean and dry; enclosure NEMA 250 Type 1\n" +
      " Available fault current at ATS terminals: 100 kA RMS symmetrical at 480 V (short circuit study)\n" +
      " Supply side overcurrent protection: molded case circuit breaker with instantaneous trip (no fuses)\n" +
      " Selectivity: not indicated for this switch\n",
  },
  {
    id: "UDel_263600_B", src: "UDel_263600_transfer_switches.txt", edits: [],
    schedule: HEAD("PROJECT TRANSFER SWITCH SCHEDULE") +
      " Project: Pramaan Test Project - Science Building 4 (fictional)\n" +
      " Tag: ATS-OS2 (optional standby; rooftop HVAC and kitchen loads)\n" +
      " Rating: 400 A, 208Y/120 V, 3 phase, 4 wire, 60 Hz\n" +
      " Neutral: switched neutral is indicated (generator is a separately derived system)\n" +
      " Transition: delayed transition is indicated (large motor loads); programmable neutral-position delay\n" +
      " Location: outdoor, roof; enclosure NEMA 250 Type 4X with lockable door (per 2.2.I)\n" +
      " Available fault current at ATS terminals: 42 kA RMS symmetrical at 208 V\n" +
      " Supply side overcurrent protection: molded case circuit breaker\n" +
      " Bypass/isolation: not required\n",
  },
  {
    id: "Duke_262416_A", src: "Duke_262416_panelboards.txt", edits: [],
    schedule: HEAD("PROJECT PANELBOARD SCHEDULE") +
      " Project: Pramaan Test Project - Data Wing 5 (fictional)\n" +
      " Panel: LP-5A, 480Y/277 V, 3 phase, 4 wire, 60 Hz\n" +
      " Bus rating: 225 A; main: 225 A 3-pole main circuit breaker\n" +
      " Circuits: 42; short circuit rating: 35 kA RMS symmetrical, fully rated (no series ratings)\n" +
      " Loads: IT equipment room (computer equipment, see 3.C)\n" +
      " Mounting: surface; location: indoor electrical room (NEMA 1 environment); not service entrance\n",
  },
  {
    id: "Columbia_262416_A", src: "Columbia_262416_panelboards.txt", edits: [],
    schedule: HEAD("PROJECT PANELBOARD SCHEDULE") +
      " Project: Pramaan Test Project - Residence Hall 9 (fictional)\n" +
      " Panel: EP-9 (emergency), 208Y/120 V, 3 phase, 4 wire, 60 Hz\n" +
      " Main: 225 A main circuit breaker; circuits: 42 breaker slots\n" +
      " Interrupting rating: 10 kA RMS symmetrical (all breakers)\n Mounting: flush; indoor corridor closet\n",
  },
];

mkdirSync(OUT, { recursive: true });
for (const it of INSTANCES) {
  const text = apply(readFileSync(join(SRC, it.src), "utf8"), it.edits, it.id);
  writeFileSync(join(OUT, `${it.id}.txt`), text.trimEnd() + "\n" + it.schedule);
  console.log(`wrote ${it.id}`);
}

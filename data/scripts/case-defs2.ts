// Held-out set "test2": case definitions + answer key rows for build-cases2.ts.
// Same row fields and verdict policy as case-defs.ts (see its header). `scan: true` = the submittal evidence is on the
// rasterized (image-only) page of the composed submittal; such rows accept NOT_SURE.
// Every document here is NEW relative to data/cases (different owners' specs, different manufacturers).
import type { Operator, Value, Verdict } from "../../core/schema.ts";

export type Trap = "clean" | "natural" | "planted" | "adversarial";
export interface Row {
  a: string; attr: string; op: Operator; v: Value; u?: string; sq: string; ev: Verdict;
  sv?: Value; subq?: string; scan?: boolean; trap: Trap; td?: string; amb?: boolean; alt?: Verdict[]; n?: string;
}
export interface Sheet { title?: string; head: string[]; rows: [string, string?][]; notes?: string[] }
export interface Matrix { title: string; head: string[]; rows: [string, string, string][]; notes?: string[] }
export type Submittal =
  | { kind: "real"; file: string }
  | { kind: "composed"; name: string; note: string; sheet?: Sheet; matrix?: Matrix; real?: { file: string; pages: number[]; raster?: number[] }[] };
export interface CaseDef2 {
  id: string; spec: string; equipment: "generator" | "transfer_switch" | "panelboard";
  description: string; blind: string; submittal: Submittal; rows: Row[];
}

export const SPEC_SOURCES2: Record<string, { owner: string; url: string }> = {
  UKY_263213_A: { owner: "University of Kentucky design standard 263213S01 Diesel generator sets (rev. 03/2026)", url: "https://facilities.uky.edu/sites/default/files/standards/263213s01_diesel_engine_generator_sets.pdf" },
  NU_263213_A: { owner: "Northwestern University design standard 26 3213 Engine generators (issued 03/29/2017)", url: "https://www.northwestern.edu/facilities/docs/construction/design_guidelines/26_electrical/NU_26%203213%20-%20ENGINE%20GENERATORS.pdf" },
  UDel_263600_A: { owner: "University of Delaware technical guideline 26 36 00 Transfer switches (rev. 10/20/2021)", url: "https://web.facilities.udel.edu/docs/FPC/fds/current/4D_DIVISION_26/26_36_00_TransferSwitches.pdf" },
  UDel_263600_B: { owner: "University of Delaware technical guideline 26 36 00 Transfer switches (rev. 10/20/2021)", url: "https://web.facilities.udel.edu/docs/FPC/fds/current/4D_DIVISION_26/26_36_00_TransferSwitches.pdf" },
  UFGS_263623_A: { owner: "UFGS (US DoD) 26 36 23 Automatic transfer switches (02/26), Part 2 excerpt", url: "https://www.wbdg.org/FFC/DOD/UFGS/UFGS%2026%2036%2023.pdf" },
  Duke_262416_A: { owner: "Duke University construction standard 26 24 16 Panelboards (release 2014.10.14)", url: "https://facilities.duke.edu/sites/default/files/26%2024%2016_Panelboards.pdf" },
  Columbia_262416_A: { owner: "Columbia University design requirements 26 24 16 Panelboards (rev. May 2016)", url: "https://cufo.columbia.edu/sites/cufo.columbia.edu/files/content/ELEC_SECTION_26_24_16_-_PANELBOARDS.pdf" },
};

const NS: Verdict[] = ["NOT_SURE"];
const KOHLER = "Kohler_500REOZVC_G5-394.pdf", TD = "ASCO_300_techdata_1195.pdf", BR = "ASCO_300_brochure.pdf", SQD = "SquareD_digest_s9_panelboards.pdf";

// ============================== GENERATORS ==============================
const GT01: CaseDef2 = {
  id: "GT01", spec: "UKY_263213_A", equipment: "generator",
  description: "UKY 263213S01 (500 kW standby, Class F rise, 125 F radiator ambient) vs the real, unmodified Kohler 500REOZVC spec sheet G5-394. All natural: family sheet with several alternators and an options list.",
  blind: "UKY 263213S01 generator standard (frozen to a 500 kW / 625 kVA 277/480 V project) vs a manufacturer generator-set specification sheet.",
  submittal: { kind: "real", file: KOHLER },
  rows: [
    { a: "1", attr: "One-source manufacturer responsibility (generator, controls, transfer switch)", op: "present", v: "one-source responsibility", sq: "assembles the standby generator sets as a matched unit", ev: "COMPLIES", sv: "Kohler one-source responsibility", subq: "Kohler Co. provides one-source responsibility for the generating system and accessories.", trap: "clean", alt: NS, n: "Sheet claims one-source responsibility; transfer switch itself is not on this sheet." },
    { a: "4", attr: "Manufacturer warranty", op: ">=", v: 1, u: "year", sq: "warranted by the manufacturer for one year or 2,000 hours, whichever occurs first", ev: "COMPLIES", sv: "one-year limited warranty", subq: "A standard one-year limited warranty covers all generator set systems and components.", trap: "clean", alt: NS, n: "The 2,000 h clause is not stated; one year matches." },
    { a: "5", attr: "Standby rating at 277/480 V", op: ">=", v: 500, u: "kW", sq: "0.8 power factor, 500 kW, 625 kVA, 752 amperes at 3300 feet altitude, 104°F (40°C).", ev: "COMPLIES", sv: 515, subq: "277/480 3 60 515/644 515/644 460/575 460/575", trap: "natural", td: "rating table lists several alternators and four temperature-rise columns", amb: true, alt: NS, n: "505-515 kW at 150/130 C rise for every 277/480 alternator; but only 450-460 kW at 105 C rise (see Class F rise row). Alternator not selected." },
    { a: "5", attr: "Rating basis: 3300 ft altitude, 104 F ambient", op: "present", v: "3300 ft, 104 F", sq: "at 3300 feet altitude, 104°F (40°C).", ev: "MISSING", trap: "natural", alt: NS, n: "Sheet rates per ISO 8528-1 and points to TIB-101 for site derates; no altitude/ambient rating basis is given." },
    { a: "5.1", attr: "Motor starting capability", op: ">=", v: 1500, u: "kVA at 30% dip", sq: "starting motor loads of 1500 kVA inrush, with a maximum voltage dip of 30%.", ev: "NOT_SURE", sv: "1350-2200 kVA at 35% dip", subq: "Peak motor starting kVA: (35% dip for voltages below)", trap: "natural", td: "different dip basis (35% vs 30%) and alternator-dependent", amb: true, alt: ["DEVIATES"], n: "5M4024 gives only 1350 kVA even at 35% dip; larger alternators 1575-2200 at 35%. No 30% figure." },
    { a: "6", attr: "Engine power", op: ">=", v: 750, u: "hp", sq: "engine shall deliver a minimum of 750 hp at a governed speed of 1800 rpm", ev: "COMPLIES", sv: 757, subq: "Max. power at rated rpm, kWm (BHP) 565 (757)", trap: "clean" },
    { a: "6", attr: "Governed speed", op: "=", v: 1800, u: "rpm", sq: "engine shall deliver a minimum of 750 hp at a governed speed of 1800 rpm", ev: "COMPLIES", sv: 1800, subq: "Rated rpm 1800", trap: "clean" },
    { a: "6.1", attr: "Isochronous governor (180 kW and larger)", op: "present", v: "isochronous", sq: "isochronous governor on 180 kW and larger generators.", ev: "COMPLIES", sv: "isochronous", subq: "Frequency regulation, no-load to full-load Isochronous", trap: "clean" },
    { a: "6.2", attr: "Starter motor voltage", op: "=", v: 24, u: "V", sq: "6.2 24-Volt positive engagement solenoid shift-starting motor.", ev: "COMPLIES", sv: 24, subq: "Starter motor rated voltage (DC) 24", trap: "clean" },
    { a: "6.3", attr: "Battery charging alternator rating", op: ">=", v: 35, u: "A", sq: "6.3 35-Ampere minimum automatic battery charging alternator with solid-state voltage regulation.", ev: "COMPLIES", sv: 80, subq: "Volts (DC) 24 Ampere rating 80", trap: "clean" },
    { a: "6.5", attr: "Air cleaner duty", op: "=", v: "heavy duty", sq: "6.5 Dry-type replaceable air cleaner elements for heavy duty application.", ev: "NOT_SURE", sv: "heavy duty air cleaner listed as an option", subq: "Air Cleaner, Heavy Duty", trap: "natural", td: "met only by an option on the options list", n: "Standard is a dry air cleaner; heavy duty appears only under Available Options." },
    { a: "6.6", attr: "Number of cylinders", op: "=", v: 6, sq: "diesel, 6 cylinders, liquid-cooled by unit-mounted radiator", ev: "COMPLIES", sv: 6, subq: "Cylinder arrangement 6, Inline", trap: "clean" },
    { a: "6.6", attr: "Radiator cooling ambient", op: ">=", v: 125, u: "F", sq: "shall properly cool the engine in 125 °F ambient with up to 0.5 inches H2O static pressure on the fan.", ev: "DEVIATES", sv: 122, subq: "Ambient temperature, _C (_F)* 50 (122)", trap: "natural", td: "122 F < 125 F (and enclosures reduce it by a further 9 F)", n: "Schedule puts the set in a sound enclosure: 113 F capability. Deviates either way." },
    { a: "6.7", attr: "EPA certified engine (40 CFR 1039)", op: "present", v: "EPA certified", sq: "Provide an EPA-certified diesel engine with a valid Certificate of Conformity per 40 CFR Part 1039", ev: "COMPLIES", sv: "Tier 2 EPA-certified for stationary emergency", subq: "Tier 2 EPA-Certified for Stationary Emergency Applications", trap: "clean", alt: NS, n: "Certificate itself not attached." },
    { a: "7.1", attr: "Insulation class", op: "=", v: "H", sq: "The insulation shall meet the NEMA standard (MG1-22.40 and 16.40) for Class H", ev: "COMPLIES", sv: "H", subq: "Material Class H", trap: "clean" },
    { a: "7.1", attr: "Temperature rise limited to Class F", op: "<=", v: 105, u: "C rise", sq: "Temperature rise of the rotor and stator shall be limited to NEMA Class F ratings.", ev: "DEVIATES", sv: "130 C standby", subq: "Temperature rise 130_C, Standby", trap: "natural", td: "130 C rise at the standby rating; at 105 C rise the 277/480 ratings are 450-460 kW (< 500 kW)", amb: true, alt: NS, n: "Interpretation: Class F rise = 105 C (NEMA MG1). The sheet's own 105 C column cannot reach 500 kW." },
    { a: "7.1", attr: "Voltage regulation", op: "<=", v: 2, u: "%", sq: "capable of maintaining voltage within +/- 2% at any constant load from 0% to 100% of rating.", ev: "COMPLIES", sv: 0.25, subq: "3-Phase Sensing, 0.25%", trap: "clean" },
    { a: "7.1", attr: "12-lead reconnectable alternator", op: "=", v: 12, u: "leads", sq: "salient-pole, brushless, 12-lead reconnectable", ev: "NOT_SURE", sv: "10/12 leads", subq: "Leads: quantity, type 10/12, Reconnectable", trap: "natural", td: "only alternator 5M4027 is 12-lead; the others listed are 10-lead", amb: true, alt: ["COMPLIES"] },
    { a: "7.1", attr: "Skewed stator", op: "present", v: "skewed stator", sq: "with amortisseur rotor windings and skewed stator for smooth voltage", ev: "NOT_SURE", sv: "two-thirds pitch stator and skewed rotor", subq: "Superior voltage waveform from a two-thirds pitch stator and skewed rotor.", trap: "natural", td: "sheet skews the rotor, spec asks for a skewed stator (same purpose)", amb: true, alt: ["DEVIATES"] },
    { a: "7.2", attr: "Voltage dip on one-step 100% load", op: "<=", v: 20, u: "%", sq: "the voltage dip shall not exceed 20% and shall recover to +/- 2% of rated voltage within one second.", ev: "MISSING", trap: "natural", alt: NS, n: "Sheet states one-step acceptance of 100% but no dip or recovery figure." },
    { a: "7.3", attr: "Sustained short circuit current", op: ">=", v: 250, u: "% for 10 s", sq: "The generator shall be capable of sustaining at least 250% of rated current for at least 10", ev: "COMPLIES", sv: "up to 300% for up to 10 s", subq: "Sustained short-circuit current of up to 300% of the rated current for up to 10 seconds.", trap: "natural", td: "'up to' wording", alt: NS },
    { a: "7.4", attr: "Line-current-sensing generator breaker", op: "present", v: "line current sensing breaker", sq: "A resettable line current sensing circuit breaker with inverse time versus current response shall", ev: "NOT_SURE", sv: "line circuit breaker option, sensing type not stated", subq: "Line Circuit Breaker (NEMA1 enclosure)", trap: "natural", td: "option only, sensing type not stated", alt: ["MISSING"] },
    { a: "10.1", attr: "Block heater", op: "=", v: "4000 W, 208/240 V", sq: "Block heater, 4000-Watt, 208/240 Volt AC.", ev: "NOT_SURE", sv: "4000 W 210/240 V option", subq: "Block Heater, 4000 W, 210/240 V, 1 Ph", trap: "natural", td: "met only by an unselected option" },
    { a: "11.1", attr: "Battery type", op: "=", v: "12 V lead-antimony", sq: "12-Volt lead - antimony battery(ies)", ev: "NOT_SURE", sv: "12 V, 950 CCA, chemistry not stated", subq: "Qty., CCA rating each Two, 950 Battery voltage (DC) 12", trap: "natural", td: "voltage matches, lead-antimony not stated; battery is an option", alt: ["MISSING"] },
    { a: "11.2", attr: "Battery charger rating", op: ">=", v: 6, u: "A", sq: "6-Ampere automatic float and equalize battery charger", ev: "NOT_SURE", sv: "equalize/float charger option, rating not stated", subq: "Battery Charger, Equalize/Float Type", trap: "natural", alt: ["MISSING"] },
    { a: "11.3", attr: "Critical silencer, 85 dBA at 10 ft", op: "<=", v: 85, u: "dBA at 10 ft", sq: "Exhaust noise shall be limited to 85 dba as measured at 10 feet in a free-field environment.", ev: "NOT_SURE", sv: "critical silencer kit option, no dBA", subq: "Exhaust Silencer, Critical (kit: PA-354894)", trap: "natural", alt: ["MISSING"] },
    { a: "11.5", attr: "Sub-base fuel tank runtime", op: ">=", v: 24, u: "h at full load", sq: "capacity to run the generator set at full load for 24 hours without refueling.", ev: "NOT_SURE", sv: "enclosure/fuel tank packages option, capacity not stated", subq: "Sound Enclosure/Fuel Tank Packages", trap: "natural", alt: ["MISSING"] },
  ],
};

const GT02: CaseDef2 = {
  id: "GT02", spec: "NU_263213_A", equipment: "generator",
  description: "Northwestern 26 3213 (Caterpillar only, no substitutions) vs Kohler 500REOZVC: typed configuration sheet + real G5-394 pages, page 2 (alternator/engine data) RASTERIZED. Natural: maker, controller not by engine maker; planted: battery, charger, silencer, tank, breaker, X''d, RS-232.",
  blind: "Northwestern 26 3213 engine-generator standard (frozen to a 500 kW project) vs a generator-set submittal (data sheet plus manufacturer pages).",
  submittal: {
    kind: "composed", name: "Kohler_500REOZVC", note: "typed configuration sheet (planted values from Kohler's real option list) + real G5-394 pages 1-4, page 2 rasterized (scanned trap)",
    sheet: {
      title: "GENERATOR SET SUBMITTAL DATA SHEET",
      head: ["Project: Pramaan Test Project - Lab Annex 7 (fictional)", "Equipment tag: EG-1 (Section 26 3213)", "Manufacturer: Kohler Co. (distributor submittal)", "Model: 500REOZVC diesel generator set; specification sheet G5-394 attached"],
      rows: [
        ["Configuration"],
        ["Rating", "500 kW / 625 kVA standby, 0.8 PF, 277/480 V, 3 phase, 4 wire, 60 Hz"],
        ["Alternator", "5M4027, 12 lead, 130 C rise at standby rating"],
        ["Controller", "APM402 with integrated hybrid voltage regulator"],
        ["Communications", "Modbus RTU through RS-232 serial port (PC software)"],
        ["Approvals", "UL 2200 listing; EPA Tier 2 certified for stationary emergency"],
        ["Alternator data"],
        ["Subtransient reactance X''d", "14.1 % (per unit base, 5M4027 at 480 V)"],
        ["Strip heater", "Alternator strip heater, thermostat controlled"],
        ["Engine and starting"],
        ["Coolant heater", "Block heater, 4000 W, 210/240 V, 1 phase, factory installed"],
        ["Batteries", "Two 12 V, 950 CCA each, flooded lead-acid (wet cell), with rack and cables"],
        ["Battery charger", "Kohler 6 A equalize/float charger, NEMA 1 wall mounted"],
        ["Exhaust", "Critical silencer kit PA-354894; 87 dBA at 10 ft from discharge"],
        ["Fuel"],
        ["Fuel tank", "UL 142 sub-base tank, 400 gal; 10.9 hours at 100% standby load"],
        ["Output protection"],
        ["Line circuit breaker", "One, 800 A, 3 pole, molded case, thermal-magnetic, 80% rated"],
        ["Warranty"],
        ["Warranty", "5-Year Comprehensive Limited Warranty"],
      ],
    },
    real: [{ file: KOHLER, pages: [1, 2, 3, 4], raster: [2] }],
  },
  rows: [
    { a: "2.1.A", attr: "Manufacturer", op: "in", v: ["Caterpillar"], sq: "Caterpillar Inc.; Engine – Generator Division (no substitutions).", ev: "DEVIATES", sv: "Kohler", subq: "Manufacturer: Kohler Co. (distributor submittal)", trap: "natural", td: "single named maker, no substitutions", alt: NS },
    { a: "1.8.B.1", attr: "Warranty period", op: ">=", v: 5, u: "years", sq: "1. Warranty Period: Five years from date of Beneficial Occupancy.", ev: "COMPLIES", sv: "5-year comprehensive", subq: "5-Year Comprehensive Limited Warranty", trap: "clean" },
    { a: "1.5.O", attr: "UL 2200 listing", op: "present", v: "UL 2200", sq: "O. Comply with UL 2200.", ev: "COMPLIES", sv: "UL 2200 listing", subq: "UL 2200 listing; EPA Tier 2 certified for stationary emergency", trap: "clean" },
    { a: "1.6.D.1", attr: "Ambient temperature capability", op: ">=", v: 40, u: "C", sq: "1. Ambient Temperature: Minus 15 to plus 40 deg C.", ev: "COMPLIES", sv: 50, subq: "Ambient temperature, _C (_F)* 50 (122)", trap: "clean", n: "50 C (45 C with enclosure) >= 40 C." },
    { a: "2.2.D.2", attr: "Steady-state voltage band", op: "<=", v: 1, u: "%", sq: "2. Steady-State Voltage Operational Bandwidth: 1 percent of rated output voltage from no load to full load.", ev: "COMPLIES", sv: 0.25, subq: "3-Phase Sensing, 0.25%", scan: true, trap: "adversarial", td: "evidence on the scanned page (APM402 0.5% on page 3 also complies)", alt: NS },
    { a: "2.2.D.4", attr: "Steady-state frequency band", op: "<=", v: 0.25, u: "%", sq: "4. Steady-State Frequency Operational Bandwidth: Plus or minus 0.25 percent of rated frequency from no load to full load.", ev: "COMPLIES", sv: 0.25, subq: "Frequency regulation, steady state 0.25%", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.2.D.7", attr: "Harmonic content / TIF", op: "<=", v: 2, u: "% THD", sq: "harmonic content measured line to neutral shall not exceed 2 percent with no slot ripple", ev: "MISSING", trap: "natural", alt: NS },
    { a: "2.2.D.8", attr: "Sustained short circuit", op: ">=", v: 300, u: "% for 10 s", sq: "system shall supply a minimum of 300 percent of rated full-load current for not less than 10 seconds", ev: "COMPLIES", sv: "up to 300% for up to 10 s", subq: "Sustained short-circuit current of up to 300% of the rated current for up to 10 seconds.", scan: true, trap: "natural", td: "scanned page; 'up to' vs 'minimum' wording", amb: true, alt: NS },
    { a: "2.2.D.9.a", attr: "Permanent magnet excitation", op: "present", v: "PM excitation", sq: "a. Provide permanent magnet excitation for power source to voltage regulator.", ev: "COMPLIES", sv: "pilot-excited PM alternator", subq: "The pilot-excited, permanent magnet (PM) alternator provides superior short-circuit capability.", trap: "clean" },
    { a: "2.3.C", attr: "Maximum piston speed", op: "<=", v: 2250, u: "fpm", sq: "C. Maximum Piston Speed for Four-Cycle Engines: 2250 fpm (11.4 m/s).", ev: "COMPLIES", sv: 1949, subq: "Piston speed, m/min. (ft./min.) 594 (1949)", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.3.K", attr: "Starting system voltage", op: "=", v: 24, u: "V", sq: "K. Starting System: 24-V electric, with negative ground.", ev: "COMPLIES", sv: 24, subq: "Starter motor rated voltage (DC) 24", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.3.K.5", attr: "Battery type", op: "=", v: "maintenance free, sealed lead acid", sq: "Battery shall be maintenance free, sealed lead acid type. No Wet Cell Or NiCad.", ev: "DEVIATES", sv: "flooded lead-acid (wet cell)", subq: "Two 12 V, 950 CCA each, flooded lead-acid (wet cell), with rack and cables", trap: "planted" },
    { a: "2.3.K.9", attr: "Battery charging alternator", op: ">=", v: 35, u: "A", sq: "Factory mounted on engine with solid-state voltage regulation and 35-A minimum continuous rating.", ev: "COMPLIES", sv: 80, subq: "Ampere rating 80", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.3.K.10.a", attr: "Charger equalizing rate", op: ">=", v: 10, u: "A", sq: "a. Operation: Equalizing-charging rate of 10 A shall be initiated automatically", ev: "DEVIATES", sv: 6, subq: "Kohler 6 A equalize/float charger, NEMA 1 wall mounted", trap: "planted" },
    { a: "2.3.K.10.g", attr: "Battery charger manufacturer", op: "in", v: ["La Marche"], sq: "g. Provide one charger for each battery bank, provide products by La Marche.", ev: "DEVIATES", sv: "Kohler", subq: "Kohler 6 A equalize/float charger, NEMA 1 wall mounted", trap: "planted", alt: NS },
    { a: "2.3.I", attr: "Silencer type", op: "=", v: "critical", sq: "I. Muffler/Silencer: Critical type, sized as recommended by engine manufacturer", ev: "COMPLIES", sv: "critical silencer kit PA-354894", subq: "Critical silencer kit PA-354894; 87 dBA at 10 ft from discharge", trap: "clean" },
    { a: "2.3.I.2", attr: "Exhaust sound level at 10 ft", op: "<=", v: 85, u: "dBA", sq: "shall be 85 dBA or less.", ev: "DEVIATES", sv: 87, subq: "Critical silencer kit PA-354894; 87 dBA at 10 ft from discharge", trap: "planted" },
    { a: "2.3.F", attr: "Coolant jacket heater", op: "present", v: "factory-installed immersion heater", sq: "F. Coolant Jacket Heater: Electric-immersion type, factory installed in coolant jacket system.", ev: "COMPLIES", sv: "4000 W block heater, factory installed", subq: "Block heater, 4000 W, 210/240 V, 1 phase, factory installed", trap: "clean" },
    { a: "2.4.B.1", attr: "Tank capacity (runtime at 100% load)", op: ">=", v: 24, u: "h", sq: "minimum 24 hours' operation at 100 percent of rated power output", ev: "DEVIATES", sv: 10.9, subq: "UL 142 sub-base tank, 400 gal; 10.9 hours at 100% standby load", trap: "planted" },
    { a: "2.5.D", attr: "Control panel designed and built by engine manufacturer", op: "present", v: "engine manufacturer's controller", sq: "D. The control panel shall be designed and built by the engine manufacturer.", ev: "DEVIATES", sv: "Kohler-designed controller on a Volvo engine", subq: "Kohler designed controllers for one-source system integration and remote communication.", trap: "natural", td: "engine maker (Volvo) is on the scanned page; controller is Kohler's", amb: true, alt: NS },
    { a: "2.5.I.2", attr: "Network link", op: "=", v: "Modbus RS-485", sq: "2. The network shall be MOD-bus isolated data link through a standard RS-485 connection.", ev: "DEVIATES", sv: "Modbus RTU via RS-232", subq: "Modbus RTU through RS-232 serial port (PC software)", trap: "planted" },
    { a: "2.6.B", attr: "Generator breaker type", op: "=", v: "insulated-case, electronic trip", sq: "B. Generator Circuit Breaker: Insulated-case, 800 A, electronic-trip type; complying with UL 489.", ev: "DEVIATES", sv: "molded case, thermal-magnetic", subq: "One, 800 A, 3 pole, molded case, thermal-magnetic, 80% rated", trap: "planted" },
    { a: "2.6.B", attr: "Breaker continuous rating (250 A and larger)", op: "=", v: 100, u: "% rated", sq: "Circuit breakers 250 Amps and larger shall be rated to carry 100% of their current rating continuously.", ev: "DEVIATES", sv: 80, subq: "One, 800 A, 3 pole, molded case, thermal-magnetic, 80% rated", trap: "planted" },
    { a: "2.8.C", attr: "Insulation class", op: "in", v: ["H", "F"], sq: "C. Electrical Insulation: Class H or Class F.", ev: "COMPLIES", sv: "H", subq: "Material Class H", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.8.F", attr: "Generator enclosure", op: "=", v: "drip-proof", sq: "F. Enclosure: Drip-proof.", ev: "COMPLIES", sv: "dripproof", subq: "Self-ventilated and dripproof construction.", scan: true, trap: "adversarial", td: "scanned page", alt: NS },
    { a: "2.8.J", attr: "Stator pitch", op: "=", v: 0.6667, sq: "J. Windings: 0.6667 pitch stator winding and fully linked amortisseur winding.", ev: "COMPLIES", sv: "two-thirds pitch", subq: "Superior voltage waveform from a two-thirds pitch stator and skewed rotor.", scan: true, trap: "adversarial", td: "scanned page; 2/3 = 0.6667", alt: NS },
    { a: "2.8.K", attr: "Sub-transient reactance", op: "<=", v: 12, u: "%", sq: "K. Sub-transient Reactance: 12 percent, maximum.", ev: "DEVIATES", sv: 14.1, subq: "14.1 % (per unit base, 5M4027 at 480 V)", trap: "planted" },
    { a: "2.8.L", attr: "Motor starting capability", op: ">=", v: 1500, u: "sKVA at 30% dip", sq: "L. Provide minimum motor starting capability of 1500 sKVA at 30% instantaneous voltage dip as defined per NEMA MG 1.", ev: "NOT_SURE", sv: "1575 kVA at 35% dip (5M4027)", subq: "480 V, 380 V 5M4027 (12 lead) 1575 (60Hz), 1100 (50Hz)", scan: true, trap: "natural", td: "scanned page; 35% dip basis, would be lower at 30%", amb: true, alt: ["DEVIATES"] },
  ],
};

// ============================== TRANSFER SWITCHES ==============================
const AT01: CaseDef2 = {
  id: "AT01", spec: "UDel_263600_A", equipment: "transfer_switch",
  description: "UDel 26 36 00 (600 A, 100 kA available, bypass/isolation required) vs ASCO Series 300: short typed cover + real Technical Data pages 2-3 and brochure pages 4, 6, 8, 9. Natural gaps: no bypass/isolation in Series 300, specific-breaker WCR below 100 kA, standard exerciser not programmable.",
  blind: "UDel 26 36 00 transfer switch guideline (frozen to a 600 A, 480 V project) vs a transfer switch submittal (cover sheet plus manufacturer pages).",
  submittal: {
    kind: "composed", name: "ASCO_300", note: "typed cover (catalog number decoded from the real ordering page, no planted values) + real ASCO Pub. 1195 pages 2-3 + real brochure pages 4, 6, 8, 9",
    sheet: {
      title: "TRANSFER SWITCH SUBMITTAL",
      head: ["Project: Pramaan Test Project - Science Building 4 (fictional)", "Equipment tag: ATS-EL1 (Section 26 36 00)", "Manufacturer: ASCO Power Technologies", "Attached: Series 300 Technical Data (Pub. 1195 DW R4) pages 2-3 and Series 300 brochure pages"],
      rows: [
        ["Catalog number", "J03ATSA30600NG0C"],
        ["Product", "ASCO Series 300 automatic transfer switch (3ATS), Group G controller"],
        ["Transition", "Open transition"],
        ["Rating", "600 A, 480 V, 3 phase, 4 wire, 60 Hz"],
        ["Poles / neutral", "3 poles, solid neutral (neutral code A)"],
        ["Enclosure", "UL Type 1 (enclosure code C)"],
        ["Optional accessories", "None (group code G0)"],
        ["Withstand and closing rating", "Per attached Technical Data, Withstand and Closing Ratings table"],
      ],
    },
    real: [{ file: TD, pages: [2, 3] }, { file: BR, pages: [4, 6, 8, 9] }],
  },
  rows: [
    { a: "2.1.B", attr: "Acceptable manufacturer", op: "in", v: ["Kohler", "ASCO", "Zenith", "generator manufacturer"], sq: "1. ASCO Power Technologies: www.ascopower.com.", ev: "COMPLIES", sv: "ASCO", subq: "Manufacturer: ASCO Power Technologies", trap: "clean" },
    { a: "Schedule", attr: "Rating", op: "=", v: "600 A, 480Y/277 V, 3 phase, 4 wire", sq: "Rating: 600 A, 480Y/277 V, 3 phase, 4 wire, 60 Hz; 3 switched poles, solid neutral", ev: "COMPLIES", sv: "600 A, 480 V, 3 phase, 4 wire", subq: "600 A, 480 V, 3 phase, 4 wire, 60 Hz", trap: "clean" },
    { a: "2.2.C.1", attr: "Transition", op: "=", v: "open transition", sq: "1. Utilize open transition transfer unless otherwise indicated or required.", ev: "COMPLIES", sv: "open transition", subq: "Open transition", trap: "clean" },
    { a: "2.2.C.2.a", attr: "Neutral", op: "=", v: "solid (un-switched)", sq: "a. Unless otherwise indicated or required, provide solid (un-switched) neutral.", ev: "COMPLIES", sv: "solid neutral", subq: "3 poles, solid neutral (neutral code A)", trap: "clean" },
    { a: "2.2.C.3", attr: "Signal-before-transfer contacts (elevators)", op: "present", v: "SBT contacts", sq: "3. Provide signal before transfer contacts for transfer switches serving elevators.", ev: "COMPLIES", sv: "two selective load disconnect contacts, standard", subq: "Selective load disconnect control contacts (two provided) which operate with time delay prior to and/or after load transfer and re-transfer.", trap: "clean", alt: NS },
    { a: "2.2.D", attr: "Contactor type (not breaker type)", op: "=", v: "contactor type", sq: "Only \"contactor type\" (open contact) transfer switches are acceptable.", ev: "COMPLIES", sv: "single-solenoid double-throw", subq: "True double-throw operation: The single solenoid design is inherently inter-locked", trap: "natural", td: "must infer contactor type from 'single solenoid, double-throw'", amb: true, alt: NS },
    { a: "2.2.F", attr: "Load classification", op: "=", v: "total system load", sq: "F. Load Classification: Classified for total system load", ev: "COMPLIES", sv: "UL 1008 total system loads", subq: "listed to UL 1008 standard for total system loads", trap: "clean" },
    { a: "2.2.G.1.a", attr: "Break-before-make with interlocks", op: "present", v: "interlocked break-before-make", sq: "a. Provide break-before-make transfer without a neutral position that is not connected to", ev: "COMPLIES", sv: "inherently interlocked", subq: "prevents contacts from being in contact with both sources at the same time", trap: "clean" },
    { a: "2.2.G.1.b", attr: "In-phase monitor (in-phase transfer indicated)", op: "present", v: "in-phase monitor", sq: "b. Where in-phase transfer is indicated, utilize in-phase monitor to initiate transfer when", ev: "COMPLIES", sv: "in-phase monitor standard", subq: "Inphase monitor to transfer motor loads, without any intentional off time", trap: "clean" },
    { a: "2.2.G.3", attr: "Control power from source being transferred to", op: "present", v: "source-derived control power", sq: "3. Obtain control power for transfer operation from line side of source to which the load is to", ev: "COMPLIES", sv: "derives power from the source being transferred to", subq: "derives power to operate from the source to which the load is being transferred", trap: "clean" },
    { a: "2.2.I.1.a", attr: "Enclosure (indoor clean, dry)", op: "in", v: ["Type 1", "Type 12"], sq: "a. Indoor Clean, Dry Locations: Type 1 or Type 12.", ev: "COMPLIES", sv: "Type 1", subq: "UL Type 1 (enclosure code C)", trap: "clean" },
    { a: "2.2.J.1", attr: "Withstand and closing rating (breaker protected)", op: ">=", v: 100, u: "kA at 480 V", sq: "Available fault current at ATS terminals: 100 kA RMS symmetrical at 480 V (short circuit study)", ev: "DEVIATES", sv: "85 kA at 480 V with specific breaker (J frame 600 A)", subq: "600 200kA 200kA 600 J 65kA 85kA 42kA 800 L", trap: "natural", td: "200 kA only with current-limiting fuses; breaker-protected rating 85 kA < 100 kA", amb: true, alt: NS, n: "Schedule: supply side is a molded case breaker, no fuses. Table column order read from the rendered page: fuses 480/600 V, max fuse, breaker 240/480/600 V." },
    { a: "2.2.K.2.c.1", attr: "Undervoltage sensing each phase, normal source", op: "present", v: "each phase", sq: "1) Undervoltage sensing for each phase of primary/normal source; adjustable", ev: "COMPLIES", sv: "three-phase under/over voltage on normal", subq: "3 — Phase under and over voltage settings on normal", trap: "clean" },
    { a: "2.2.K.2.c.2", attr: "Undervoltage sensing, emergency source", op: "present", v: "undervoltage sensing", sq: "2) Undervoltage sensing for alternate/emergency source; adjustable dropout/pickup", ev: "COMPLIES", sv: "single-phase sensing on emergency", subq: "single phase sensing on emergency source", trap: "adversarial", td: "single-phase emergency sensing is enough here (spec does not ask for each phase on the emergency side)" },
    { a: "2.2.K.2.c.3", attr: "Underfrequency sensing, emergency source", op: "present", v: "underfrequency sensing", sq: "3) Underfrequency sensing for alternate/emergency source; adjustable", ev: "COMPLIES", sv: "under/over frequency on both sources", subq: "Under and over frequency settings on normal and emergency.", trap: "clean" },
    { a: "2.2.K.2.d.2", attr: "Auxiliary contacts per position", op: ">=", v: 1, u: "set per position", sq: "2) Auxiliary contacts; one set(s) for each switch position.", ev: "COMPLIES", sv: "one set standard", subq: "Two (2) for normal and two (2) for emergency position (one set is standard).", trap: "clean" },
    { a: "2.2.K.2.e.1", attr: "Engine start time delay", op: "present", v: "adjustable", sq: "1) Engine generator start time delay; delays engine start signal to override", ev: "COMPLIES", sv: "0-6 s (1C)", subq: "adjustable to 0 to 6 seconds (Feature 1C)", trap: "clean" },
    { a: "2.2.K.2.e.4", attr: "Signal-before-transfer contact time delay", op: "present", v: "adjustable", sq: "4) Signal before transfer (load disconnect) contact time delay.", ev: "NOT_SURE", sv: "pre/post signal delay is optional accessory 31Z; cover lists no accessories", subq: "Pre and post signal time delay for selective load disconnect with a programmable bypass on source failures – adjustable 0 to 5 minutes (specify ASCO Optional accessory 31Z)", trap: "natural", td: "standard contacts 'operate with time delay' but the adjustable delay is an option", amb: true, alt: ["COMPLIES"] },
    { a: "2.2.K.2.e.5", attr: "Engine cooldown time delay", op: "present", v: "adjustable", sq: "5) Engine generator cooldown time delay; delays engine shutdown following", ev: "COMPLIES", sv: "0-60 min (2E)", subq: "Unloaded running time delay for engine cooldown – adjustable 0 to 60 minutes (Feature 2E)", trap: "clean" },
    { a: "2.2.K.2.g", attr: "Programmable engine exerciser with memory retention", op: "present", v: "programmable exerciser", sq: "g. Engine Exerciser: Provides programmable scheduled exercising of engine generator", ev: "DEVIATES", sv: "weekly, 20 min, not adjustable (programmable 11BE not ordered)", subq: "Engine exerciser to automatically test backup generator each week—with or without load 20 minutes not adjustable.", trap: "natural", td: "programmable exerciser is optional bundle 11BE; cover says no optional accessories (G0)", alt: NS },
    { a: "2.2.K.3", attr: "Status indications", op: "present", v: "source position and availability", sq: "a. Connected to alternate/emergency source.", ev: "COMPLIES", sv: "LED switch position and source availability", subq: "LED indicators for switch position, source availability, not in auto, and alert condition", trap: "clean" },
    { a: "Schedule / 2.2.L", attr: "Bypass/isolation transfer switch", op: "present", v: "bypass/isolation", sq: "Bypass/isolation: REQUIRED - provide a bypass/isolation transfer switch per paragraph L", ev: "DEVIATES", sv: "Series 300 automatic transfer switch only (no bypass/isolation)", subq: "ASCO Series 300 automatic transfer switch (3ATS), Group G controller", trap: "natural", td: "Series 300 has no bypass/isolation model", alt: ["MISSING", "NOT_SURE"] },
  ],
};

const AT02: CaseDef2 = {
  id: "AT02", spec: "UFGS_263623_A", equipment: "transfer_switch",
  description: "UFGS 26 36 23 Part 2 excerpt (400 A, four switched poles, 65 kA at 480 V, three-phase sensing on both sources) vs ASCO Series 300: typed cover + real Technical Data pages 2-3 with page 3 (WCR table) RASTERIZED + brochure pages 4, 6, 8. Natural: single-phase emergency sensing, breaker WCR 50 kA; planted: solid neutral on cover.",
  blind: "UFGS 26 36 23 automatic transfer switch Part 2 (frozen to a 400 A, 480 V project) vs a transfer switch submittal (cover sheet plus manufacturer pages).",
  submittal: {
    kind: "composed", name: "ASCO_300", note: "typed cover (one planted value: neutral code) + real ASCO Pub. 1195 pages 2-3 with page 3 rasterized (scanned trap) + real brochure pages 4, 6, 8",
    sheet: {
      title: "TRANSFER SWITCH SUBMITTAL",
      head: ["Project: Pramaan Test Project - Hangar Support Facility 2 (fictional)", "Equipment tag: ATS-LR2 (Section 26 36 23)", "Manufacturer: ASCO Power Technologies", "Attached: Series 300 Technical Data pages 2-3 (Pub. 1195 DW R4) and brochure pages"],
      rows: [
        ["Catalog number", "J03ATSA30400NGXC"],
        ["Product", "ASCO Series 300 automatic transfer switch (3ATS), open transition, Group G controller"],
        ["Rating", "400 A, 480 V, 3 phase, 4 wire, 60 Hz"],
        ["Poles / neutral", "3 switched poles, solid neutral plate (neutral code A)"],
        ["Enclosure", "UL Type 1 (enclosure code C), wall mounted"],
        ["Listing", "UL 1008; for emergency and legally required standby systems"],
        ["Optional accessories", "11BE feature bundle (programmable exerciser, event log, RS-485); 14AA/14BA auxiliary contacts; 44G strip heater with thermostat"],
        ["Withstand and closing rating", "See attached Technical Data, Withstand and Closing Ratings table (J frame, 400 A)"],
        ["Warranty", "24 months standard"],
      ],
    },
    real: [{ file: TD, pages: [2, 3], raster: [3] }, { file: BR, pages: [4, 6, 8] }],
  },
  rows: [
    { a: "2.1.a", attr: "Voltage", op: "=", v: 480, u: "V ac", sq: "a. Voltage: 480 volts ac.", ev: "COMPLIES", sv: 480, subq: "400 A, 480 V, 3 phase, 4 wire, 60 Hz", trap: "clean" },
    { a: "2.1.b", attr: "Amperage", op: "=", v: 400, u: "A", sq: "b. Amperage: 400 amps ac.", ev: "COMPLIES", sv: 400, subq: "400 A, 480 V, 3 phase, 4 wire, 60 Hz", trap: "clean" },
    { a: "2.1.f", attr: "Poles", op: "=", v: "four switched (switched neutral)", sq: "f. Poles: Four switched poles. One of the poles is the neutral.", ev: "DEVIATES", sv: "3 switched poles, solid neutral", subq: "3 switched poles, solid neutral plate (neutral code A)", trap: "planted", td: "switched neutral (code B) exists but was not ordered" },
    { a: "2.1", attr: "No circuit-breaker-type switches", op: "present", v: "non-breaker mechanism", sq: "Switches utilizing circuit breakers are not acceptable.", ev: "COMPLIES", sv: "single-solenoid double-throw", subq: "True double-throw operation: The single solenoid design is inherently inter-locked", trap: "clean", alt: NS },
    { a: "2.1", attr: "UL 1008 listing", op: "present", v: "UL 1008", sq: "accordance with applicable requirements of NEMA ICS 2, UL 1008 and UL 1066.", ev: "COMPLIES", sv: "UL 1008", subq: "listed to UL 1008 standard for total system loads", trap: "clean", n: "NEMA ICS 2 / UL 1066 not mentioned; row is about the UL 1008 listing." },
    { a: "2.1.g", attr: "Close and withstand rating at 480 V", op: ">=", v: 65, u: "kA", sq: "Minimum UL listed close and withstand ratings at 480 VAC must be 65 kA.", ev: "DEVIATES", sv: "50 kA at 480 V with specific breaker (J frame 400 A)", subq: "J 400 A row, specific breaker columns: 65kA (240 V), 50kA (480 V), 42kA (600 V)", scan: true, trap: "natural", td: "scanned WCR table; breaker-protected (schedule) rating 50 kA < 65 kA; fuse rating 200 kA not applicable", amb: true, alt: NS, n: "Submittal quote is a transcription of the image row; there is no text layer on that page." },
    { a: "2.1.g", attr: "UL 1008 3-cycle listing", op: "=", v: "3 cycle", sq: "UL 1008 for 3 cycle close and withstand ratings.", ev: "NOT_SURE", sv: "UL 1008 tested, duration not stated on submitted pages", subq: "All Withstand and Closing Rating values are tested in accordance with UL 1008.", scan: true, trap: "natural", td: "scanned page; cycle basis not on the submitted pages", alt: ["COMPLIES"] },
    { a: "2.1.i", attr: "Silver alloy contacts", op: "present", v: "silver alloy", sq: "i. Phase and Neutral Contacts: Provide contacts with silver alloy composition.", ev: "MISSING", trap: "natural", alt: NS },
    { a: "2.1.1", attr: "Undervoltage sensing each phase, normal", op: "present", v: "each phase", sq: "Provide undervoltage sensing for each phase in the normal/preferred source.", ev: "COMPLIES", sv: "three-phase on normal", subq: "3 — Phase under and over voltage settings on normal", trap: "clean" },
    { a: "2.1.1", attr: "Dropout adjustable range", op: "range", v: { min: 75, max: 98 }, u: "% of nominal", sq: "Provide sensing circuit with adjustable dropout, 75-98 percent of nominal value", ev: "NOT_SURE", sv: "adjustable in 1% increments, range not stated", subq: "Voltage and Frequency parameters adjustable in 1% increments", trap: "natural", alt: ["MISSING"] },
    { a: "2.1.2", attr: "Override (engine start) time delay range", op: "range", v: { min: 0, max: 6 }, u: "s", sq: "commit-to-start delay circuit, 0.0-6.0 seconds.", ev: "COMPLIES", sv: "0-6 s", subq: "adjustable to 0 to 6 seconds (Feature 1C)", trap: "clean" },
    { a: "2.1.3", attr: "Three-phase sensing on emergency source", op: "=", v: "three-phase", sq: "Three-phase sensing must be provided on the normal and emergency source.", ev: "DEVIATES", sv: "single-phase on emergency", subq: "single phase sensing on emergency source", trap: "natural" },
    { a: "2.1.4", attr: "Transfer to alternate time delay range", op: "range", v: { min: 0, max: 5 }, u: "min", sq: "delay for transfer switches as indicated, adjustable 0-5 minutes.", ev: "COMPLIES", sv: "0-60 min", subq: "Transfer to emergency time delay – adjustable 0 to 60 minutes (Feature 2B)", trap: "clean", n: "Range covers the required range." },
    { a: "2.1.5", attr: "Retransfer time delay range", op: "range", v: { min: 0, max: 30 }, u: "min", sq: "Re-transfer to normal source time delay, adjustable 0-30 minutes.", ev: "COMPLIES", sv: "0-10 h", subq: "Re-transfer to normal time delay – adjustable 0 to 10 hours (Feature 3A)", trap: "clean" },
    { a: "2.1.6", attr: "Programmable exerciser (daily/weekly/bi-weekly/monthly)", op: "present", v: "programmable", sq: "Initiates exercise cycle at preset intervals adjustable from on a daily, weekly,", ev: "COMPLIES", sv: "11BE programmable exerciser ordered", subq: "A fully programmable engine exerciser with seven independent routines to exercise the engine generator, with or without loads, on a daily, weekly, bi – weekly or monthly basis.", trap: "clean", n: "11BE is listed on the cover." },
    { a: "2.1.7", attr: "Engine shutdown delay range", op: "range", v: { min: 0, max: 5 }, u: "min", sq: "Provide time delay that is adjustable from 0 to 5 minutes", ev: "COMPLIES", sv: "0-60 min", subq: "Unloaded running time delay for engine cooldown – adjustable 0 to 60 minutes (Feature 2E)", trap: "clean" },
    { a: "2.1.8", attr: "Engine starting contacts rating", op: ">=", v: 5, u: "A at 250 VAC", sq: "Provide 1 isolated normally closed and 1 isolated normally open contact that is rated 5 A at 250", ev: "MISSING", trap: "natural", alt: NS },
    { a: "2.1.14", attr: "Unassigned auxiliary contacts per position", op: ">=", v: "2 NO + 2 NC, 10 A at 240 V", sq: "Provide two normally open and two normally closed, single-pole, double-throw auxiliary contacts", ev: "NOT_SURE", sv: "two per position (14AA/14BA), form and rating not stated", subq: "Two (2) for normal and two (2) for emergency position (one set is standard).", trap: "natural", amb: true, alt: ["DEVIATES"] },
    { a: "2.1.15.d", attr: "Transfer override switch", op: "present", v: "override switch", sq: "d. Provide a transfer override switch.", ev: "MISSING", trap: "natural", alt: NS, n: "Only test and time-delay bypass soft keys are described on the submitted pages." },
    { a: "2.1.18", attr: "In-phase monitor (5 electrical degrees, 2 Hz)", op: "present", v: "in-phase monitor", sq: "Relay compares phase relationship and frequency difference between normal and emergency sources", ev: "NOT_SURE", sv: "in-phase monitor standard; acceptance window not stated", subq: "Inphase monitor to transfer motor loads, without any intentional off time", trap: "natural", alt: ["COMPLIES"] },
    { a: "2.3.a", attr: "Enclosure type", op: "=", v: "NEMA Type 1", sq: "a. Provide ATS and accessories in a wall-mounted, ventilated NEMA 250, Type 1, smooth sheet metal", ev: "COMPLIES", sv: "UL Type 1, wall mounted", subq: "UL Type 1 (enclosure code C), wall mounted", trap: "clean" },
    { a: "2.3.a", attr: "Enclosure metal gauge", op: "<=", v: 14, u: "gauge", sq: "Provide at least No. 14 metal gauge.", ev: "MISSING", trap: "natural", alt: NS },
    { a: "2.3.c", attr: "Thermostatic enclosure heater", op: "present", v: "thermostat heater", sq: "c. Provide thermostatically controlled heater within enclosure to prevent condensation over", ev: "COMPLIES", sv: "44G strip heater with thermostat", subq: "Accessory 44G Strip Heater with thermostat, wired to load terminals", trap: "clean" },
  ],
};

const AT03: CaseDef2 = {
  id: "AT03", spec: "UDel_263600_B", equipment: "transfer_switch",
  description: "UDel 26 36 00 (400 A 208 V, delayed transition, switched neutral, outdoor Type 4X lockable) vs a contractor's TWO-COLUMN compliance matrix ('requirement | offered') + real ASCO brochure pages 4, 6, 9, 11. Adversarial: matrix says 'Comply' on rows that deviate (solid neutral, Type 3R, standard exerciser) and takes an exception the literature contradicts.",
  blind: "UDel 26 36 00 transfer switch guideline (frozen to a 400 A, 208 V outdoor project) vs a contractor compliance matrix plus manufacturer pages.",
  submittal: {
    kind: "composed", name: "ASCO_300_matrix", note: "typed two-column compliance matrix (contractor statements, several wrong) + real ASCO brochure pages 4, 6, 9, 11",
    matrix: {
      title: "SPECIFICATION COMPLIANCE MATRIX",
      head: ["Project: Pramaan Test Project - Science Building 4 (fictional)", "Section 26 36 00 Transfer Switches, tag ATS-OS2", "Offered: ASCO Series 300 delayed transition transfer switch, catalog J3ADTSA30400CGXF", "Manufacturer literature attached after this matrix."],
      rows: [
        ["2.1.B", "Acceptable manufacturers: Kohler (basis of design), ASCO, Zenith", "Comply. ASCO Power Technologies, Series 300."],
        ["Sched.", "400 A, 208Y/120 V, 3 phase, 4 wire, 60 Hz", "Comply. 400 A, 208 V, 3 phase, 4 wire."],
        ["Sched.", "Switched neutral (separately derived system)", "Comply. Solid neutral plate furnished"],
        ["2.2.C.1", "Delayed transition (indicated)", "Comply. 3ADTS delayed transition."],
        ["2.2.G.2", "Programmable time delay in neutral position", "Comply. Load disconnect delay 0 to 5 min."],
        ["2.2.D", "Contactor type only; no breaker type", "Comply. Dual solenoid operating mechanism."],
        ["2.2.F", "Classified for total system load", "Comply. UL 1008 total system load."],
        ["2.2.I.1.b", "Outdoor locations: NEMA 250 Type 4X", "Comply. UL Type 3R enclosure (code F)."],
        ["2.2.I.2", "Lockable door(s) for outdoor locations", "Exception. Standard non-locking latch."],
        ["2.2.J.1", "WCR not less than available fault (42 kA at 208 V, breaker protected)", "Comply. 50 kA at 240 V, specific breaker."],
        ["2.2.K.2.c", "Undervoltage sensing, each phase of normal source", "Comply. Three phase sensing on normal."],
        ["2.2.K.2.c", "Undervoltage and underfrequency sensing, emergency source", "Comply. Single phase voltage sensing and under frequency sensing on emergency."],
        ["2.2.K.2.d", "Signal before transfer (load disconnect) contacts", "Comply. Two load disconnect contacts."],
        ["2.2.K.2.e", "Engine generator cooldown time delay", "Exception. Cooldown delay not provided."],
        ["2.2.K.2.g", "Programmable engine exerciser, with or without load; memory retention", "Comply. Standard engine exerciser, weekly."],
        ["2.2.K.3", "Status indications: source connected, emergency available", "Comply. LED indicators on door."],
      ],
    },
    real: [{ file: BR, pages: [4, 6, 9, 11] }],
  },
  rows: [
    { a: "2.1.B", attr: "Acceptable manufacturer", op: "in", v: ["Kohler", "ASCO", "Zenith", "generator manufacturer"], sq: "1. ASCO Power Technologies: www.ascopower.com.", ev: "COMPLIES", sv: "ASCO", subq: "Comply. ASCO Power Technologies, Series 300.", trap: "clean" },
    { a: "Schedule", attr: "Rating", op: "=", v: "400 A, 208Y/120 V, 3 phase, 4 wire", sq: "Rating: 400 A, 208Y/120 V, 3 phase, 4 wire, 60 Hz", ev: "COMPLIES", sv: "400 A, 208 V", subq: "Comply. 400 A, 208 V, 3 phase, 4 wire.", trap: "clean" },
    { a: "Schedule", attr: "Switched neutral", op: "=", v: "switched neutral", sq: "Neutral: switched neutral is indicated (generator is a separately derived system)", ev: "DEVIATES", sv: "solid neutral", subq: "Comply. Solid neutral plate furnished", trap: "adversarial", td: "matrix says Comply but offers a solid neutral" },
    { a: "2.2.C.1 / Schedule", attr: "Delayed transition", op: "=", v: "delayed transition", sq: "Transition: delayed transition is indicated (large motor loads); programmable neutral-position delay", ev: "COMPLIES", sv: "3ADTS", subq: "Comply. 3ADTS delayed transition.", trap: "clean" },
    { a: "2.2.G.2.a", attr: "Programmable neutral-position time delay", op: "present", v: "programmable delay", sq: "a. Provide break-before-make transfer with programmable time delay in a neutral", ev: "COMPLIES", sv: "0-5 min load disconnect delay", subq: "Delayed transition load disconnect time delay – adjustable 0 to 5 minutes.", trap: "clean" },
    { a: "2.2.D", attr: "Contactor type (not breaker type)", op: "=", v: "contactor type", sq: "Only \"contactor type\" (open contact) transfer switches are acceptable.", ev: "COMPLIES", sv: "dual solenoid mechanism", subq: "Comply. Dual solenoid operating mechanism.", trap: "clean", alt: NS },
    { a: "2.2.F", attr: "Load classification", op: "=", v: "total system load", sq: "F. Load Classification: Classified for total system load", ev: "COMPLIES", sv: "UL 1008 total system loads", subq: "listed to UL 1008 standard for total system loads", trap: "clean" },
    { a: "2.2.I.1.b", attr: "Outdoor enclosure", op: "=", v: "Type 4X", sq: "b. Outdoor Locations: Type 4X.", ev: "DEVIATES", sv: "Type 3R", subq: "Comply. UL Type 3R enclosure (code F).", trap: "adversarial", td: "matrix says Comply; 3R is not 4X" },
    { a: "2.2.I.2", attr: "Lockable door (outdoor)", op: "present", v: "lockable door", sq: "2. Provide lockable door(s) for outdoor locations.", ev: "DEVIATES", sv: "non-locking latch", subq: "Exception. Standard non-locking latch.", trap: "clean", td: "declared exception" },
    { a: "2.2.J.1", attr: "Withstand and closing rating (breaker protected)", op: ">=", v: 42, u: "kA at 208 V", sq: "Available fault current at ATS terminals: 42 kA RMS symmetrical at 208 V", ev: "COMPLIES", sv: "50 kA at 240 V specific breaker", subq: "Comply. 50 kA at 240 V, specific breaker.", trap: "clean", n: "Brochure page 11 WCR table shows 50 kA (240 V, specific breaker) for J 260/400; Technical Data shows 65 kA. Either >= 42." },
    { a: "2.2.K.2.c.1", attr: "Undervoltage sensing each phase, normal source", op: "present", v: "each phase", sq: "1) Undervoltage sensing for each phase of primary/normal source; adjustable", ev: "COMPLIES", sv: "three-phase on normal", subq: "3 — Phase under and over voltage settings on normal", trap: "clean" },
    { a: "2.2.K.2.c.2-3", attr: "Undervoltage and underfrequency sensing, emergency", op: "present", v: "UV and UF on emergency", sq: "3) Underfrequency sensing for alternate/emergency source; adjustable", ev: "COMPLIES", sv: "single-phase voltage + under frequency on emergency", subq: "Comply. Single phase voltage sensing and", trap: "adversarial", td: "single-phase is enough here" },
    { a: "2.2.K.2.d.3", attr: "Signal before transfer contacts", op: "present", v: "SBT contacts", sq: "3) Signal before transfer (load disconnect) contacts; for selective load", ev: "COMPLIES", sv: "two load disconnect contacts", subq: "Comply. Two load disconnect contacts.", trap: "clean" },
    { a: "2.2.K.2.e.5", attr: "Engine cooldown time delay", op: "present", v: "adjustable", sq: "5) Engine generator cooldown time delay; delays engine shutdown following", ev: "NOT_SURE", sv: "matrix: not provided; brochure: 0-60 min standard (2E)", subq: "Exception. Cooldown delay not provided.", trap: "adversarial", td: "contractor's exception contradicts the attached literature", amb: true, alt: ["COMPLIES"], n: "Brochure page 6 lists 'Unloaded running time delay for engine cooldown – adjustable 0 to 60 minutes (Feature 2E)' as standard." },
    { a: "2.2.K.2.g", attr: "Programmable engine exerciser", op: "present", v: "programmable", sq: "g. Engine Exerciser: Provides programmable scheduled exercising of engine generator", ev: "DEVIATES", sv: "standard weekly exerciser, 20 min, not adjustable", subq: "Comply. Standard engine exerciser, weekly.", trap: "adversarial", td: "matrix says Comply; brochure: standard exerciser is not adjustable, programmable is option 11BE (not in catalog no.)", alt: NS },
    { a: "2.2.K.2.g", attr: "Exerciser memory retention during outage", op: "present", v: "memory retention", sq: "selectable with or without transfer to load; provides memory retention during power", ev: "COMPLIES", sv: "battery maintains exerciser clock", subq: "Battery to Maintain Engine Exerciser Clock Settings", trap: "clean" },
    { a: "2.2.K.3", attr: "Status indications", op: "present", v: "source position and availability", sq: "c. Alternate/emergency source available.", ev: "COMPLIES", sv: "LED indicators", subq: "Comply. LED indicators on door.", trap: "clean" },
  ],
};

// ============================== PANELBOARDS ==============================
const PB01: CaseDef2 = {
  id: "PB01", spec: "Duke_262416_A", equipment: "panelboard",
  description: "Duke 26 24 16 (copper bus, copper 200% neutral for computer loads, copper ground, 25% spare, door-in-door) vs Square D NF: typed panel data sheet + real Digest section 9 NF pages 28, 30, 31, 33, 35. Planted: aluminum bus/neutral/ground, 100% neutral, screw-on trim, 6 spaces of 42 (the aluminum ground bar is also the catalogue default).",
  blind: "Duke 26 24 16 panelboard standard (frozen to a 225 A 480Y/277 V panel) vs a panelboard submittal (data sheet plus manufacturer catalogue pages).",
  submittal: {
    kind: "composed", name: "SquareD_NF", note: "typed panel data sheet (several planted selections, all real NF catalogue options) + real Square D Digest section 9 pages 28, 30, 31, 33, 35",
    sheet: {
      title: "PANELBOARD SUBMITTAL DATA SHEET",
      head: ["Project: Pramaan Test Project - Data Wing 5 (fictional)", "Panel: LP-5A (Section 26 24 16)", "Manufacturer: Square D by Schneider Electric", "Product: NF panelboard, 480Y/277 Vac (Digest section 9 pages attached)"],
      rows: [
        ["Ratings"],
        ["System", "480Y/277 V, 3 phase, 4 wire, 60 Hz"],
        ["Mains", "225 A, main circuit breaker interior NF442L2"],
        ["Main breaker", "JGL36225 PowerPacT J, 225 A, 3 pole, factory assembled"],
        ["Short circuit rating", "35 kA RMS symmetrical, fully rated"],
        ["Bus"],
        ["Phase bus", "Tin-plated aluminum (standard interior, no C suffix)"],
        ["Neutral", "100% rated, aluminum, solid neutral included with interior"],
        ["Ground bar", "Aluminum equipment ground bar kit PK27GTA"],
        ["Sub-feed / feed-through lugs", "None"],
        ["Branch devices"],
        ["Branch breakers", "EGB bolt-on E-frame thermal-magnetic, 35 kA at 480Y/277 V"],
        ["Circuits", "42 circuits: 36 poles with breakers, 6 spaces"],
        ["Enclosure"],
        ["Box / front", "MH56 box, NEMA Type 1, surface; standard trim front NC56S (screw-on cover, no hinged door)"],
      ],
    },
    real: [{ file: SQD, pages: [28, 30, 31, 33, 35] }],
  },
  rows: [
    { a: "3.A", attr: "Approved manufacturer / series", op: "in", v: ["Square D NF", "Square D NQ", "Square D I-Line", "Eaton PRL", "GE Series A", "GE CCB"], sq: "Square D (NF, NQ, or I-line Series)", ev: "COMPLIES", sv: "Square D NF", subq: "Product: NF panelboard, 480Y/277 Vac", trap: "clean" },
    { a: "Schedule", attr: "Bus / main rating", op: ">=", v: 225, u: "A", sq: "Bus rating: 225 A; main: 225 A 3-pole main circuit breaker", ev: "COMPLIES", sv: 225, subq: "JGL36225 PowerPacT J, 225 A, 3 pole, factory assembled", trap: "clean" },
    { a: "Schedule", attr: "Short circuit rating, fully rated", op: ">=", v: 35, u: "kA", sq: "short circuit rating: 35 kA RMS symmetrical, fully rated (no series ratings)", ev: "COMPLIES", sv: 35, subq: "35 kA RMS symmetrical, fully rated", trap: "clean" },
    { a: "3.B", attr: "Phase bus material", op: "=", v: "copper", sq: "Provide full length 75⁰C copper busbars, ratings as required.", ev: "DEVIATES", sv: "tin-plated aluminum", subq: "Tin-plated aluminum (standard interior, no C suffix)", trap: "planted", td: "copper ('C' suffix) interior exists in the attached catalogue" },
    { a: "3.B", attr: "No sub-feed lugs", op: "present", v: "no sub-feed lugs", sq: "Subfeed lug arrangements are not permitted.", ev: "COMPLIES", sv: "none", subq: "Sub-feed / feed-through lugs None", trap: "clean" },
    { a: "3.C", attr: "Neutral bus material", op: "=", v: "copper", sq: "Provide full length 75⁰C copper neutral busbar.", ev: "DEVIATES", sv: "aluminum", subq: "100% rated, aluminum, solid neutral included with interior", trap: "planted" },
    { a: "3.C", attr: "200% neutral (feeds computer equipment)", op: "=", v: 200, u: "% neutral", sq: "Panelboards feeding computer equipment shall be provided with 200% neutral bus", ev: "DEVIATES", sv: 100, subq: "100% rated, aluminum, solid neutral included with interior", trap: "planted", td: "schedule says the panel feeds IT equipment" },
    { a: "3.D", attr: "Ground bus material", op: "=", v: "copper", sq: "D. Provide copper ground bus.", ev: "DEVIATES", sv: "aluminum ground bar kit", subq: "Aluminum equipment ground bar kit PK27GTA", trap: "natural", td: "catalogue default: an aluminum ground bar kit is included with NF interiors" },
    { a: "3.E", attr: "Factory-installed main breaker", op: "present", v: "factory installed main", sq: "E. Provide a factory installed main circuit breaker in all panelboards.", ev: "COMPLIES", sv: "factory assembled main", subq: "JGL36225 PowerPacT J, 225 A, 3 pole, factory assembled", trap: "clean" },
    { a: "3.F", attr: "Thermal-magnetic bolt-on breakers (no plug-in)", op: "=", v: "thermal-magnetic bolt-on", sq: "Plug-in assemblies are not permitted.", ev: "COMPLIES", sv: "EGB bolt-on thermal-magnetic", subq: "EGB bolt-on E-frame thermal-magnetic, 35 kA at 480Y/277 V", trap: "clean" },
    { a: "3.F", attr: "HACR rating", op: "present", v: "HACR", sq: "(i.e. HACR for heating, air conditioning, and refrigerating equipment, etc.).", ev: "COMPLIES", sv: "UL listed HACR type", subq: "All EDB, EGB, and EJB circuit breakers are UL Listed as HACR Type.", trap: "clean" },
    { a: "3.F", attr: "Thermal element calibration", op: "=", v: 40, u: "C", sq: "elements shall be calibrated for 40⁰C or shall be ambient compensating type", ev: "NOT_SURE", sv: "50 C calibration only with CA suffix (standard implied 40 C)", subq: "For 50oC calibration, use a CA suffix.", trap: "natural", td: "40 C only implied", amb: true, alt: ["COMPLIES"] },
    { a: "3.F", attr: "Breakers rated 75 C", op: "=", v: 75, u: "C", sq: "F. All breakers (main and branch) shall be rated 75⁰C.", ev: "MISSING", trap: "natural", alt: NS },
    { a: "3.L", attr: "Spare capacity (spaces)", op: ">=", v: 25, u: "%", sq: "L. Provide 25% spare capacity in each panelboard for both demand and space.", ev: "DEVIATES", sv: "6 of 42 = 14%", subq: "42 circuits: 36 poles with breakers, 6 spaces", trap: "planted", td: "needs arithmetic: 6/42 = 14% < 25%" },
    { a: "3.M", attr: "Door-in-door / hinged trim", op: "present", v: "door-in-door", sq: "M. Provide door-in-door / hinged trim for all panels.", ev: "DEVIATES", sv: "screw-on standard trim", subq: "standard trim front NC56S (screw-on cover, no hinged door)", trap: "planted", td: "hinged door-in-door trim exists in the attached catalogue page" },
    { a: "3.N", attr: "Enclosure NEMA type (indoor)", op: "=", v: "NEMA 1", sq: "N. Match NEMA rating of panelboard to associated environment.", ev: "COMPLIES", sv: "NEMA Type 1", subq: "MH56 box, NEMA Type 1, surface", trap: "clean" },
  ],
};

const PB02: CaseDef2 = {
  id: "PB02", spec: "Columbia_262416_A", equipment: "panelboard",
  description: "Columbia 26 24 16 (preferred GE/Siemens, bolt-on breakers, Yale S511 locks, 20% spare breakers) vs Square D NQ: typed panel data sheet + real Digest section 9 NQ pages 12, 15, 21, 23. Planted: QO plug-on breakers, standard lock, 4 spares of 42.",
  blind: "Columbia 26 24 16 panelboard design requirements (frozen to a 225 A 208Y/120 V emergency panel) vs a panelboard submittal (data sheet plus manufacturer catalogue pages).",
  submittal: {
    kind: "composed", name: "SquareD_NQ", note: "typed panel data sheet (planted selections from real NQ options) + real Square D Digest section 9 pages 12, 15, 21, 23",
    sheet: {
      title: "PANELBOARD SUBMITTAL DATA SHEET",
      head: ["Project: Pramaan Test Project - Residence Hall 9 (fictional)", "Panel: EP-9 (Section 26 24 16)", "Manufacturer: Square D by Schneider Electric", "Product: NQ panelboard, 240 Vac max (Digest section 9 pages attached)"],
      rows: [
        ["System", "208Y/120 V, 3 phase, 4 wire, 60 Hz"],
        ["Mains", "225 A main circuit breaker, interior NQ42L2C, copper bus"],
        ["Branch breakers", "QO plug-on, 10 kA interrupting rating"],
        ["Circuits", "42 slots: 38 active breakers, 4 spare breakers"],
        ["Front", "Hinged door-in-door trim front"],
        ["Locks", "One Square D standard lock on inner door"],
        ["Enclosure", "MH50 box, NEMA Type 1, flush"],
        ["Nameplate", "Engraved laminated plastic: panel feed, voltage and phase, EMERGENCY, capacity"],
        ["Interrupting rating", "10 kA RMS symmetrical, shown on panel schedule"],
      ],
    },
    real: [{ file: SQD, pages: [12, 15, 21, 23] }],
  },
  rows: [
    { a: "2.1", attr: "Preferred vendors", op: "in", v: ["General Electric", "Siemens"], sq: "2.1 Preferred vendors:", ev: "NOT_SURE", sv: "Square D", subq: "Manufacturer: Square D by Schneider Electric", trap: "natural", td: "'preferred' is not a closed list", amb: true, alt: ["COMPLIES"] },
    { a: "Schedule", attr: "System voltage", op: "=", v: "208Y/120 V, 3 phase, 4 wire", sq: "Panel: EP-9 (emergency), 208Y/120 V, 3 phase, 4 wire, 60 Hz", ev: "COMPLIES", sv: "208Y/120 V", subq: "208Y/120 V, 3 phase, 4 wire, 60 Hz", trap: "clean" },
    { a: "Schedule / 3.2", attr: "Main circuit breaker (no main lugs)", op: "=", v: "225 A main breaker", sq: "Main: 225 A main circuit breaker; circuits: 42 breaker slots", ev: "COMPLIES", sv: "225 A main breaker", subq: "225 A main circuit breaker, interior NQ42L2C, copper bus", trap: "clean" },
    { a: "2.2 / 3.5", attr: "Door-in-door construction", op: "present", v: "door-in-door", sq: "3.5 Provide door-in-door construction.", ev: "COMPLIES", sv: "hinged door-in-door trim", subq: "Hinged door-in-door trim front", trap: "clean" },
    { a: "2.7", attr: "Bolt-on ('built-on') breakers", op: "=", v: "bolt-on", sq: "2.7 All circuit breakers shall be built-on type.", ev: "DEVIATES", sv: "QO plug-on", subq: "QO plug-on, 10 kA interrupting rating", trap: "planted", td: "source text says 'built-on' (read as bolt-on); QOB bolt-on exists in the attached page", amb: true, alt: NS },
    { a: "2.8 / Schedule", attr: "Interrupting rating", op: ">=", v: 10, u: "kA", sq: "Interrupting rating: 10 kA RMS symmetrical (all breakers)", ev: "COMPLIES", sv: 10, subq: "10 kA RMS symmetrical, shown on panel schedule", trap: "clean" },
    { a: "3.4", attr: "Engraved exterior label", op: "present", v: "engraved label with feed, voltage, phase, normal/emergency, capacity", sq: "3.4 The panel shall have a large engraved label permanently affixed on its exterior that clearly", ev: "COMPLIES", sv: "engraved laminated plastic", subq: "Engraved laminated plastic: panel feed, voltage and phase, EMERGENCY, capacity", trap: "clean" },
    { a: "3.6", attr: "Enclosure steel gauge", op: "<=", v: 16, u: "gauge galvanized", sq: "3.6 Enclosure: Code gauge galvanized steel, with a minimum of 16 gauge.", ev: "MISSING", trap: "natural", alt: NS },
    { a: "3.7", attr: "Locks (42 or more slots)", op: "=", v: "four Yale S511, No. 47 key", sq: "Panelboards with 42 or more circuit breaker slots shall be secured with four (4) Yale S511", ev: "DEVIATES", sv: "one Square D standard lock", subq: "One Square D standard lock on inner door", trap: "planted" },
    { a: "3.8", attr: "Spare circuit breakers", op: ">=", v: 20, u: "%", sq: "3.8 Provide a minimum of 20 percent spare circuit breakers in each panel", ev: "DEVIATES", sv: "4 of 42 = 9.5%", subq: "42 slots: 38 active breakers, 4 spare breakers", trap: "planted", td: "needs arithmetic" },
    { a: "Schedule", attr: "Breaker slots", op: ">=", v: 42, u: "slots", sq: "Main: 225 A main circuit breaker; circuits: 42 breaker slots", ev: "COMPLIES", sv: 42, subq: "42 slots: 38 active breakers, 4 spare breakers", trap: "clean" },
  ],
};

export const CASES2: CaseDef2[] = [GT01, GT02, AT01, AT02, AT03, PB01, PB02];

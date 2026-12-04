// Freeze one concrete "project" instantiation of each real owner guide spec.
// Input : data/cases/src/<spec>.txt  (pdftotext -layout of the ORIGINAL PDF, whitespace-normalized; see SOURCES.md)
// Output: data/cases/src/instantiated/<ID>.txt  (then build-cases.ts typesets it into a PDF)
// Every edit is a bracket choice / blank fill / deletion of an unused optional paragraph — what a spec writer does.
// Each edit must match (whitespace-flexible) or the script throws, so the diff original→instantiated is auditable.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../cases/src");
const OUT = join(SRC, "instantiated");
const PROJECT = "Pramaan Test Project - Data Hall 2 (fictional)";

type Edit =
  | { rep: string; to: string; all?: boolean }        // replace literal (whitespace-flexible)
  | { cut: string; until: string; keepUntil?: boolean } // delete from `cut` through `until`
  | { tail: string; to: string };                       // replace everything from `tail` to end

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flex = (s: string) => esc(s.trim()).replace(/\s+/g, "\\s+");

function apply(text: string, edits: Edit[], id: string): string {
  for (const e of edits) {
    if ("rep" in e) {
      const re = new RegExp(flex(e.rep), e.all ? "g" : "");
      if (!re.test(text)) throw new Error(`[${id}] not found: ${e.rep}`);
      re.lastIndex = 0;
      text = text.replace(re, e.to);
    } else if ("cut" in e) {
      const re = new RegExp(`${flex(e.cut)}[\\s\\S]*?${flex(e.until)}`);
      if (!re.test(text)) throw new Error(`[${id}] cut not found: ${e.cut} … ${e.until}`);
      text = text.replace(re, e.keepUntil ? e.until : "");
    } else {
      const i = text.search(new RegExp(flex(e.tail)));
      if (i < 0) throw new Error(`[${id}] tail not found: ${e.tail}`);
      text = text.slice(0, i) + e.to;
    }
  }
  const left = text.match(/\[[^\]\n]{0,80}\]/g)?.filter((b) => !/^\[\d/.test(b)) ?? [];
  if (left.length) console.warn(`[${id}] brackets left (check):`, left.slice(0, 8));
  return text;
}

const PART3_NOTE = "PART 3 - EXECUTION\n\n (PART 3 is not reproduced in this test instantiation; it contains installation\n and field-testing requirements only, no product requirements.)\n";

interface Inst { id: string; src: string; edits: Edit[]; schedule?: string }

const INSTANCES: Inst[] = [
  // ---------------- 26 24 13 SWITCHBOARDS ----------------
  {
    id: "UH_262413_A", src: "UH_262413_switchboards.txt",
    edits: [
      { rep: "Insert Project Name", to: PROJECT, all: true },
      { rep: "[VERIFY THE FOLLOWING]", to: "", all: true },
      { rep: "[SELECT CONDUCTOR TYPE]", to: "" },
      { rep: "SELECT/EDIT 3. - 8. DIGITAL METERING.", to: "" },
      { rep: "[Document provisions for future bus extension.]", to: "Document provisions for future bus extension." },
      { rep: "Coordination Study[, Emergency Power System Selective Coordination Study]", to: "Coordination Study, Emergency Power System Selective Coordination Study" },
      { rep: "dead front, [NEMA 1] enclaves", to: "dead front, NEMA 1 enclaves" },
      { rep: "[outdoor weatherproof] construction", to: "indoor construction" },
      { rep: "[front and rear access] [front and side access]", to: "front and rear access" },
      { rep: "[Outdoor weatherproof enclosures shall be provided for switchboard sections as scheduled or shown on the Drawings.]", to: "" },
      { rep: "4) [A \"waveform capture\" function to store voltage and current waveforms in memory for analysis via the communications port.]", to: "4) A \"waveform capture\" function to store voltage and current waveforms in memory for analysis via the communications port." },
      { rep: "[individually-mounted] [group-mounted]", to: "individually-mounted" },
      { rep: "[1200 amp] Frame", to: "1200 amp Frame" },
      { rep: "[800 amp] Frame", to: "800 amp Frame" },
      { rep: "[65,000 amperes minimum] [__________ amperes minimum]", to: "65,000 amperes minimum", all: true },
      { rep: "[100%] [80%] rated", to: "100% rated" },
      { rep: "[Main and branch switches shall be provided with blown fuse protection for use with the electric trip.]", to: "Main and branch switches shall be provided with blown fuse protection for use with the electric trip." },
      { rep: "B. [Mimic Bus:", to: "B. Mimic Bus:" },
      { rep: "painted directly on the switchgear.]", to: "painted directly on the switchgear." },
    ],
    schedule: `PROJECT SWITCHBOARD SCHEDULE (Drawing E-601, one-line diagram - reproduced for this test)

 Tag: SWBD-MSB-1 (service entrance switchboard, Electrical Room 101)
 System: 480Y/277 volts, 3-phase, 4-wire, 60 Hz, solidly grounded wye.
 Main bus: 3000 amperes, copper, full-length.
 Integrated equipment short circuit rating: 65,000 amperes RMS symmetrical.
 Main device: 3000 A frame circuit breaker, 3-pole, 100% rated, electronic
   trip with ground fault (LSIG).
 Feeders: (4) 800 A frame and (6) 400 A frame molded case circuit breakers.
 Enclosure: NEMA 1, indoor, front and rear access.`,
  },
  {
    id: "VA_262413_B", src: "VA_262413_switchboards.txt",
    edits: [
      { cut: "SPEC WRITER NOTES: Use this section only", until: "renumber the paragraphs." },
      { cut: "SPEC WRITER NOTES: Select the Type I or", until: "Government." },
      { cut: "//A. Type I: Switchboard shall be front accessible", until: "5. Full height wiring gutter covers for access to wiring terminals." },
      { rep: "//B. Type II:", to: "A. Type II:" },
      { rep: "access to wiring terminals.//", to: "access to wiring terminals." },
      { cut: "SPEC WRITER NOTES: Include paragraph F", until: "this point." },
      { cut: "//F. Main Bonding Jumper:", until: "system common ground point.//" },
      { cut: "A. Type I Switchboard: Provide UL listed", until: "interchangeable with each other.", },
      { cut: "SPEC WRITER NOTES: Select power type or", until: "for the particular project." },
      { rep: "B. Type II Switchboard:", to: "A. Type II Switchboard:" },
      { rep: "//1. Provide UL listed and labeled molded case", to: "1. Provide UL listed and labeled molded case" },
      { rep: "//6) Ground fault trip point.", to: "6) Ground fault trip point." },
      { rep: "7) Ground fault trip delay.//", to: "7) Ground fault trip delay." },
      { rep: "interchangeable with each other. //", to: "interchangeable with each other." },
      { cut: "SPEC WRITER NOTES: Show breaker frame", until: "on the drawings." },
      { cut: "SPEC WRITER NOTES: Select the desired", until: "paragraph below." },
      { cut: "//B. Non-adjustable Trip Molded Case Circuit Breakers:", until: "automatically cause all the poles of the breaker to open. //" },
      { rep: "//C. Adjustable Trip Molded Case Circuit Breakers:", to: "B. Adjustable Trip Molded Case Circuit Breakers:" },
      { rep: "//f. Ground fault trip point.", to: "f. Ground fault trip point." },
      { rep: "g. Ground fault trip delay.//", to: "g. Ground fault trip delay." },
      { rep: "interchangeable with each other. //", to: "interchangeable with each other." },
      { cut: "//2.7 ELECTRIC UTILITY COMPANY EQUIPMENT", until: "metering equipment.//" },
      { rep: "//2.8 SURGE PROTECTIVE DEVICES (SPD)", to: "2.8 SURGE PROTECTIVE DEVICES (SPD)" },
      { rep: "contacts for alarm.//", to: "contacts for alarm." },
      { rep: "//2.9 METERING", to: "2.9 METERING" },
      { rep: "protective devices for metering as shown on the drawings.//", to: "protective devices for metering as shown on the drawings." },
      { tail: "PART 3 - EXECUTION", to: PART3_NOTE },
    ],
    schedule: `PROJECT SWITCHBOARD SCHEDULE (Drawing E-601 - reproduced for this test)

 Tag: SWBD-DP-2 (distribution switchboard, Type II, service entrance)
 System: 480Y/277 volts, 3-phase, 4-wire, 60 Hz.
 Main bus: 1600 amperes, copper, full-length.
 Short circuit rating: 65,000 amperes RMS symmetrical (available fault
   current at this location: 58,000 A).
 Main breaker: 1600 A frame, solid-state adjustable trip.
 Feeders: (2) 600 A, (4) 400 A, (4) 225 A frame, individually mounted.
 SPD: integral, service entrance switchboard rating per 2.8.G.
 Enclosure: NEMA 1, indoor, free standing.`,
  },
  {
    id: "TXST_262413_C", src: "TXST_262413_switchboards.txt",
    edits: [],
    schedule: `PROJECT SWITCHBOARD SCHEDULE (Drawing E-601 - reproduced for this test)

 Tag: MDS-1 (main distribution switchboard)
 System: 480/277 volts, three-phase, 4-wire, solidly grounded wye, 60 Hz.
 Main bus: 2000 amperes, copper.
 Short circuit rating (maximum available fault current): 65,000 amperes
   RMS symmetrical.
 Main device: 2000 A circuit breaker, individually mounted.
 Distribution: (3) 400 A, (6) 225 A circuit breakers, plus 15% spaces
   equipped with breakers.
 Metering: Electro Industries Shark meter with MODBUS to BACnet gateway.`,
  },
  // ---------------- 26 32 13 GENERATORS ----------------
  {
    id: "UH_263213_A", src: "UH_263213_generators.txt",
    edits: [
      { rep: "Insert Project Name", to: PROJECT, all: true },
      { rep: "generator set[s] required", to: "generator set required" },
      { rep: "[diesel] engine-driven generator sets.", to: "diesel engine-driven generator sets." },
      { rep: "[Refer to Section 26 32 15, \"Generator Paralleling Switchgear\", for generator paralleling switchgear.]", to: "" },
      { rep: "[Texas Commission on Environmental Quality (TCEQ)]", to: "Texas Commission on Environmental Quality (TCEQ)", all: true },
      { rep: "[Houston-Galveston]", to: "Houston-Galveston", all: true },
      { rep: "generator system [and paralleling switchgear] shall", to: "generator system shall" },
      { rep: "[These tests shall be conducted in Houston, Texas,", to: "These tests shall be conducted in Houston, Texas," },
      { rep: "witness the test].", to: "witness the test." },
      { rep: "Provide [a] new [diesel] [outdoor rated] engine-driven generator set[s], complete with safety devices,[main output breaker], [weatherproof enclosure] and vibration isolators.", to: "Provide a new diesel outdoor rated engine-driven generator set, complete with safety devices, main output breaker, weatherproof enclosure and vibration isolators." },
      { cut: "[Engine fuel tank fill, supply,", until: "specified under Division 23.]" },
      { rep: "Unit[s] shall be capable", to: "Unit shall be capable" },
      { rep: "based on [an ONAN ______________________] generator", to: "based on an ONAN 500 kW standby diesel generator" },
      { rep: "standby capacity of [_________] kW and [_________] kVA at 0.8-PF, with an output of [_________] amperes while generating [480Y/277] volt", to: "standby capacity of 500 kW and 625 kVA at 0.8-PF, with an output of 752 amperes while generating 480Y/277 volt" },
      { rep: "capable of developing [________] kW and [________] kVA for motor starting with a maximum voltage dip of [15%] [30%]", to: "capable of developing 1,100 kVA for motor starting with a maximum voltage dip of 30%" },
      { rep: "2. [A permanent magnet generator (PMG)", to: "2. A permanent magnet generator (PMG)" },
      { rep: "With ( ) motor starting kVA applied", to: "With 1,100 motor starting kVA applied" },
      { rep: "performance requirements specified herein.]", to: "performance requirements specified herein." },
      { rep: "D. [Diesel] Engine:", to: "D. Diesel Engine:" },
      { rep: "[fuel injected full diesel] engine", to: "fuel injected full diesel engine" },
      { rep: "[Hydraulic] [or] [electronic] speed-sensing", to: "Electronic speed-sensing" },
      { rep: "Air cleaner[, fuel] and lube", to: "Air cleaner, fuel and lube" },
      { rep: "1. [Diesel Fuel System:", to: "7. Diesel Fuel System:" },
      { rep: "shall not exceed [_________] gph.]", to: "shall not exceed 35.0 gph." },
      { rep: "2. Cooling System: The cooling system shall be [unit mounted] radiator", to: "8. Cooling System: The cooling system shall be unit mounted radiator" },
      { rep: "[______°F] [-10°F]", to: "-10°F" },
      { rep: "[______°F] [122°F]", to: "122°F" },
      { rep: "3. Emissions Compliance: The generator set engine shall comply", to: "9. Emissions Compliance: The generator set engine shall comply" },
      { rep: "[______'] [50'] altitude and an ambient temperature of [_________°F] [10 to 122°F]", to: "50' altitude and an ambient temperature of 10 to 122°F" },
      { rep: "[______ hp fire pump (star-delta reduced voltage starting)]", to: "100 hp fire pump (star-delta reduced voltage starting)" },
      { rep: "[a _____ kVA UPS System with input filters]", to: "a 150 kVA UPS System with input filters" },
      { rep: "input current to [____] amps", to: "input current to 180 amps" },
      { rep: "[two] [four] step loads", to: "two step loads" },
      { cut: "c. [0% to 75% kW load", until: "d. [0% to 100% kW load at 0.4 lagging PF.]" },
      { rep: "[audible alarm,]", to: "audible alarm," },
      { rep: "h. [Low fuel in main tank warning]", to: "h. Low fuel in main tank warning" },
      { rep: "q. [Motorized damper(s) not open warning (Level 2 only)]", to: "q. Spare" },
      { rep: "[Customer alarm]", to: "Customer alarm", all: true },
      { rep: "3. [Provide two dry auxiliary contacts", to: "3. Provide two dry auxiliary contacts" },
      { rep: "monitored by the BAS.]", to: "monitored by the BAS." },
      { rep: "[both sets shall be spare] [one set shall be monitored by the BAS and on set is spare] [one set shall de-energize damper motor operators (Level 2 only) and one set is spare.]", to: "one set shall be monitored by the BAS and on set is spare." },
      { rep: "[Flush] [Surface] mounted", to: "Flush mounted" },
      { rep: "[hardwired] [microprocessor based annunciator with network communication]", to: "microprocessor based annunciator with network communication" },
      { rep: "13) [Spare/Customer alarm] [Low fuel in main tank warning]", to: "13) Low fuel in main tank warning" },
      { rep: "14) [Spare/Customer alarm] [Fuel in outer tank]", to: "14) Fuel in outer tank" },
      { rep: "15) [Spare/Customer alarm] [Motorized damper(s) not open warning (Level 2 only)]", to: "15) Spare/Customer alarm" },
      { rep: "have [one] [two] [KIM #Hotstart (480 volt, 1-phase)] [KIM #Hotstart (208 volt, 1-phase)] or approved equal, [5000W] jacket-water heater[s]", to: "have one KIM #Hotstart (480 volt, 1-phase) or approved equal, 5000W jacket-water heater" },
      { rep: "of the [\"critical\"] type", to: "of the \"critical\" type" },
      { rep: "[required shall be shipped pre-installed and piped on top of the generator enclosure.]", to: "required shall be shipped pre-installed and piped on top of the generator enclosure." },
      { cut: "[shown on the Division 23 Drawings, shall be provided", until: "recommended by the generator set manufacturer.]" },
      { cut: "6. [In Skid Diesel Fuel Transfer/Day Tank:", until: "field wiring to the fuel oil control panel.]" },
      { rep: "1. [In Skid Diesel Fuel Tank: Each generator set", to: "6. In Skid Diesel Fuel Tank: Each generator set" },
      { rep: "The tank shall be [_________] gallons capacity", to: "The tank shall be 1,000 gallons capacity" },
      { rep: "field wiring to the fuel oil control panel.]", to: "field wiring to the fuel oil control panel." },
      { cut: "2. Fuel Oil Transfer Pump: Engine generator set skid", until: "g. Pump running (green).]" },
      { cut: "3. Remote Day Tank: Provide a remote", until: "to be monitored by Division [23]." },
      { cut: "4. [Natural Gas Regulator/Piping:", until: "to the engine carburetor.]" },
      { rep: "5. [Vibration Isolation: Suitable aluminum housed", to: "Vibration Isolation: Suitable aluminum housed" },
      { rep: "from the supporting structure.]", to: "from the supporting structure." },
      { cut: "6. [Vibration Isolation: Mount the generator on a spring isolated", until: "electroplated to prevent corrosion.]" },
      { rep: "9. [Generator Outdoor Housing:", to: "Generator Outdoor Housing:" },
      { rep: "Silencers shall be installed [on] [inside] enclosure.", to: "Silencers shall be installed inside enclosure." },
      { rep: "bird screen [and motorized damper (Level 2 only)] and a grill", to: "bird screen and a grill" },
      { rep: "[Motor-operated intake dampers shall be interlocked to open on unit start-up and close on unit shutdown (Level 2 only).]", to: "" },
      { rep: "finish painted [in a color selected by the Architect] [in the manufacturer's standard color.]", to: "finish painted in the manufacturer's standard color." },
      { cut: "10. [Generator Set Mounted Load Bank:", until: "as shown on the drawings.]" },
      { tail: "PART 3 - EXECUTION", to: PART3_NOTE },
    ],
  },
  {
    id: "TXST_263213_A", src: "TXST_263213_generators.txt",
    edits: [],
    schedule: `PROJECT GENERATOR SCHEDULE (Drawing E-602 - reproduced for this test)

 Tag: GEN-1 (standby/emergency generator set, outdoor, weatherproof housing)
 Rating: 500 kW / 625 kVA standby at 0.8 power factor.
 Output: 480Y/277 volts, three phase, 4-wire, 60 Hz.
 Fuel: diesel, 250 gallon minimum double-walled sub-base storage tank.
 Main line circuit breaker: 800 A, 3-pole, thermal-magnetic.`,
  },
  ...(["PRIME", "STANDBY"] as const).map((mode): Inst => ({
    id: mode === "PRIME" ? "VA_263213_PRIME" : "VA_263213_STANDBY", src: "VA_263213_generators.txt",
    edits: [
      { cut: "SPEC WRITER NOTE: Use this section only", until: "renumber the paragraphs." },
      { rep: "//G. Section 26 24 13, DISTRIBUTION SWITCHBOARDS: Requirements for secondary distribution switchboards.//", to: "G. Section 26 24 13, DISTRIBUTION SWITCHBOARDS: Requirements for secondary distribution switchboards." },
      { cut: "SPEC WRITER NOTE: Include the following paragraph for projects", until: "with the structural engineer." },
      { cut: "//c. Certification from the manufacturer that a representative", until: "experience data or other methods.//" },
      { cut: "SPEC WRITER NOTE: Edit or include the", until: "project requirements." },
      { cut: "//e. Vibration isolation system performance data", until: "and vibration isolation.//" },
      { cut: "SPEC WRITER NOTE: Power Rating is based", until: "and project scope." },
      { rep: "1. Power Rating: //Emergency Standby// // //", to: mode === "PRIME" ? "1. Power Rating: Prime Power" : "1. Power Rating: Emergency Standby" },
      { rep: "2. Voltage: //120/208V// //277/480V// //________V//", to: "2. Voltage: 277/480V" },
      { rep: "3. Rated Power: //_____// kW //_____// kVA continuous)", to: "3. Rated Power: 500 kW (625 kVA continuous)" },
      { rep: "4. Power Factor: //0.8// //_____// lagging", to: "4. Power Factor: 0.8 lagging" },
      { rep: "5. Engine Generator Application: //stand-alone// //parallel with utility source// //parallel with other generators on an isolated bus// //parallel with other engine generators and a utility source//", to: "5. Engine Generator Application: stand-alone" },
      { rep: "8. Phases: //3 Phase, Wye// //3 Phase, Delta//", to: "8. Phases: 3 Phase, Wye" },
      { rep: "operating at // // meters (//____// feet) above sea level //in a ventilated room// which will have average ambient air temperature ranging from a minimum of // // °C (// // °F) in winter to maximum of // // °C (// // °F) in summer.", to: "operating at 305 meters (1,000 feet) above sea level in a ventilated room which will have average ambient air temperature ranging from a minimum of 4 °C (40 °F) in winter to maximum of 40 °C (104 °F) in summer." },
      { cut: "SPEC WRITER NOTE: Include the paragraph below to conform", until: "project requirements." },
      { rep: "//F. Provide a 120-volt oil heater for exterior engine generator.//", to: "" },
      { rep: "//separate self-supporting// //integral// day tank", to: "integral day tank" },
      { rep: "for a //4-hour// period", to: "for a 4-hour period" },
      { cut: "SPEC WRITER NOTE: In the following", until: "above the engine." },
      { rep: "with // fin-tube radiator mounted on the engine generator, // fin-tube remote radiator, // and integral engine driven circulating pump, // as shown", to: "with fin-tube radiator mounted on the engine generator, and integral engine driven circulating pump, as shown" },
      { rep: "//C. Water circulating pumps shall be", to: "C. Water circulating pumps shall be" },
      { rep: "after the engine stops. //", to: "after the engine stops." },
      { rep: "driven by // multiple belts from engine shaft // a totally enclosed electric motor //.", to: "driven by multiple belts from engine shaft." },
      { cut: "SPEC WRITER NOTE: Coordinate motor", until: "with the engine generator." },
      { cut: "SPEC WRITER NOTE: Coordinate fresh air", until: "into the air intake." },
      { cut: "SPEC WRITER NOTE: Include the following paragraph only when", until: "into the airstream." },
      { rep: "//1. Where a turbocharger is required,", to: "1. Where a turbocharger is required," },
      { rep: "filtered lubrication system. //", to: "filtered lubrication system." },
      { cut: "SPEC WRITER NOTE: Edit and include the VA", until: "requirements." },
      { rep: "F. // Roof // Wall // Sleeves:", to: "F. Wall Sleeves:" },
      { rep: "C. Batteries shall be //nickel-cadmium// //lead-acid// high discharge rate", to: "C. Batteries shall be lead-acid high discharge rate" },
      { cut: "SPEC WRITER NOTE: Designer shall select", until: "project specifics and scope." },
      { cut: "//A. Generator circuit breaker shall be molded case type.", until: "by other protective devices.//" },
      { rep: "//B. Generator circuit breaker shall be molded-case, electronic-trip type,", to: "A. Generator circuit breaker shall be molded-case, electronic-trip type," },
      { rep: "shut down by other protective devices.//\n", to: "shut down by other protective devices.\n" },
      { cut: "//C. Generator circuit breaker shall be insulated-case", until: "by other protective devices.//" },
      { rep: "//D. Integrate ground-fault indication with other engine generator alarm indications.//", to: "D. Integrate ground-fault indication with other engine generator alarm indications." },
      { rep: "installed at //the Engineering Control Center// //location as shown on the drawings//.", to: "installed at location as shown on the drawings." },
      { cut: "SPEC WRITER NOTE: Include the following paragraph when enclosure", until: "snow load, etc." },
      { rep: "//2.16 SOUND-ATTENUATED ENCLOSURE", to: "2.16 SOUND-ATTENUATED ENCLOSURE" },
      { rep: "//C. Enclosure shall be weatherproof and sound-attenuated", to: "C. Enclosure shall be weatherproof and sound-attenuated" },
      { cut: "//D. Enclosure shall be walk-in type", until: "single unit operation condition.//" },
      { tail: "PART 3 - EXECUTION", to: PART3_NOTE },
    ],
  })),
  // ---------------- TRANSFORMERS ----------------
  {
    id: "SMU_26C_A", src: "SMU_26C_padmount_transformers.txt",
    edits: [
      { rep: "(range may also be specified).", to: "(range may also be specified). Rating for this project: 1500 kVA." },
      { rep: "shall be ___________, {make a selection from Table 1} Dual voltages are also available.", to: "shall be 12470 Delta, 95 kV BIL. Dual voltages are also available." },
      { rep: "shall be ___________, {make a selection from Table 1}", to: "shall be 480Y/277, 30 kV BIL." },
      { rep: "The minimum trip setting shall be XX amps, and curve profile shall be the EF, KF, TF, F, or H.", to: "The minimum trip setting shall be 100 amps, and curve profile shall be the EF, KF, TF, F, or H." },
      { rep: "(non-standard options are in yellow)", to: "(non-standard options are in yellow; all listed items are required for this project unless marked optional)" },
      { rep: "Core loss evaluation (A-factor) ______$/watt", to: "Core loss evaluation (A-factor) 5.00 $/watt" },
      { rep: "Winding loss evaluation (B-factor)_________$/watt", to: "Winding loss evaluation (B-factor) 1.50 $/watt" },
    ],
    schedule: `PROJECT TRANSFORMER SCHEDULE (Drawing E-603 - reproduced for this test)

 Tag: T-1 (three-phase pad-mounted distribution transformer, outdoor)
 Rating: 1500 kVA, 55 C average winding rise (65 C at 112%) per 2.5.
 Primary: 12470 Delta, 95 kV BIL, loop feed dead-front (200 A bushing wells).
 Secondary: 480Y/277 V, 30 kV BIL.
 Impedance: 5.75% nominal (Table 2), tolerance per 2.6.
 Primary protection: bayonet fuses in series with ELSP current-limiting fuses.
 Switching: one four-position V-blade loadbreak switch.
 Dielectric fluid: Envirotemp FR3 per 6.2.`,
  },
  {
    id: "UH_261219_A", src: "UH_261219_padmount_transformers.txt",
    edits: [
      { cut: "Maintain Section format, including the UH master spec", until: "after this Section has been edited for the Project." },
      { rep: "<Insert Project Name>", to: PROJECT, all: true },
      { rep: "<Insert Issue Name>", to: "Issued for Construction", all: true },
      { rep: "<Insert U of H Proj #>", to: "UH-TEST-0001", all: true },
      { rep: "<Insert Issue Date>", to: "2026-11-30", all: true },
      { rep: "5. Refer to riser for transformer kVA ratings.", to: "5. Refer to riser for transformer kVA ratings (1500 kVA, see schedule)." },
      { tail: "PART 3 - EXECUTION", to: PART3_NOTE },
    ],
    schedule: `PROJECT TRANSFORMER SCHEDULE / RISER (Drawing E-603 - reproduced for this test)

 Tag: T-2 (oil-filled pad mounted transformer, building service)
 Rating: 1500 kVA, three phase, 60 Hz, 65 C rise.
 Primary: 12,500 V delta, 95 kV BIL, loop feed, dead front.
 Secondary: 277/480 V wye, 30 kV BIL.
 Windings: copper. Fluid: mineral oil, ASTM D3487 Type II.`,
  },
  {
    id: "UBC_261200_A", src: "UBC_261200_mv_transformers.txt",
    edits: [
      { rep: ".1 Continuous (XXX) KVA rated output.", to: ".1 Continuous 1500 KVA rated output." },
      { rep: ".2 (XXX) KVA fan cooled rated output.", to: ".2 2250 KVA fan cooled rated output." },
      { rep: "Rated secondary voltage 347/600V or 120/208V.", to: "Rated secondary voltage 347/600V." },
      { rep: "range (0-XXX) amps", to: "range (0-1200) amps" },
    ],
  },
  {
    id: "NU_261200_DRY", src: "NU_261200_mv_transformers.txt",
    edits: [
      { rep: "PROJECT NAME ____________ FOR: ___________", to: `PROJECT NAME ${PROJECT} FOR: Pramaan test`, all: true },
      { rep: "JOB # ________", to: "JOB # 0001", all: true },
      { rep: "A. (Delete This Paragraph If Not Required) [Interruption", to: "A. Interruption" },
      { rep: "no fewer than [two] calendar weeks", to: "no fewer than two calendar weeks" },
      { rep: "5. Comply with NFPA 70E.]", to: "5. Comply with NFPA 70E." },
      { rep: "(Edit For Project Conditions)", to: "" },
      { rep: "Select Paragraph 2.2, 2.3, or 2.4 below per Project Requirements", to: "" },
      { cut: "2.2 LIQUID-FILLED DISTRIBUTION AND POWER TRANSFORMERS", until: "9. Two stainless steel ground pads." },
      { rep: "close coupling to [a metal enclosed air load break switch section] [an air terminal chamber provided with the transformer].", to: "close coupling to an air terminal chamber provided with the transformer." },
      { rep: "close coupling to [a switchgear section] [a switchboard section].", to: "close coupling to a switchboard section." },
      { rep: "G. Optional [Surge Arresters: Distribution class, one for each primary phase; complying with IEEE C62.11 and NEMA LA 1; within high-voltage compartment.]", to: "G. Surge Arresters: Distribution class, one for each primary phase; complying with IEEE C62.11 and NEMA LA 1; within high-voltage compartment." },
      { rep: "H. Basic Impulse Level: [60 for 5 kV] [95 for 15 kV].", to: "H. Basic Impulse Level: 95 for 15 kV." },
      { cut: "2.4 PAD-MOUNTED, LIQUID-FILLED TRANSFORMERS", until: "12. ANSI tank grounding provisions shall be furnished in both compartments.", },
      { tail: "PART 3 - EXECUTION", to: PART3_NOTE },
    ],
    schedule: `PROJECT TRANSFORMER SCHEDULE (Drawing E-603 - reproduced for this test)

 Tag: T-3 (indoor dry type unit substation transformer, per 2.3)
 Rating: 1500 kVA AA / 2000 kVA FA (fan cooled, +33%).
 Primary: 12,470 V delta, 95 kV BIL. Secondary: 480Y/277 V.
 Nominal impedance: 5.75%, tolerance +/- 7-1/2% (2.3.M).
 Enclosure: NEMA 1 ventilated, indoor.`,
  },
];

mkdirSync(OUT, { recursive: true });
for (const inst of INSTANCES) {
  let t = apply(readFileSync(join(SRC, inst.src), "utf8"), inst.edits, inst.id);
  if (inst.schedule) t = t.trimEnd() + "\n\f" + inst.schedule + "\n";
  writeFileSync(join(OUT, `${inst.id}.txt`), t);
  console.log("wrote", inst.id);
}

// UFGS: notes stripped by hand into a template (the guide is 36 pp of designer notes); two instantiations.
const tmpl = readFileSync(join(OUT, "UFGS_262413.tmpl.txt"), "utf8");
const UFGS: Record<string, Record<string, string>> = {
  UFGS_262413_A: {
    MAIN_BUS: "2000", SCCR: "65,000",
    ENCLOSURE: " a. Enclosure: NEMA ICS 6 Type 1.\n\n b. Enclosure: bolted together with removable bolt-on side and rear covers.",
  },
  UFGS_262413_B: {
    MAIN_BUS: "4000", SCCR: "100,000",
    ENCLOSURE: " a. Enclosure: NEMA ICS 6 Type 4X fabricated entirely of 12 gauge\n    ASTM A240/A240M type 304 or 304L stainless steel.\n\n b. Enclosure: bolted together with removable bolt-on side and hinged\n    rear covers, and sloping roof downward toward rear.\n\n c. Front and rear doors: provided with stainless steel padlockable\n    vault handles with a three point catch.\n\n d. Bases, frames and channels of enclosure: corrosion resistant and\n    fabricated of ASTM A240/A240M type 304 or 304L stainless steel.\n    Separate sections using vertical steel barriers.",
  },
};
for (const [id, vars] of Object.entries(UFGS)) {
  writeFileSync(join(OUT, `${id}.txt`), tmpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`));
  console.log("wrote", id);
}

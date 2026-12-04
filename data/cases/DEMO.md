# Demo pair: SB01

- **Spec:** `data/cases/specs/UFGS_262413_A__SYNTHETIC-ALTERED.pdf` (5 pages). This is UFGS 26 24 13 Switchboards with its brackets frozen to 2000 A, 65,000 A SCCR and NEMA Type 1.
- **Submittal:** `data/cases/submittals/SB01_Siemens_FCII__SYNTHETIC-ALTERED.pdf` (4 pages). Page 1 is a typeset data sheet. Pages 2-4 are real, unmodified pages 10-12 of the Siemens catalogue (FCI/FCII).
- **Key:** 20 rows: 14 COMPLIES, 6 DEVIATES, 0 MISSING, 0 NOT_SURE. All submittal evidence is on page 1.

## Why this pair
1. **The spec is safe to show.** UFGS is a US government work and public domain, so we can put it on screen and share the PDF without copyright worries.
2. **It looks like a real review.** It has a real guide spec, a believable data sheet and real catalogue pages behind it.
3. **It does not cry wolf.** 14 of the 20 rows comply. The demo shows the tool confirming good things with quotes, not only finding faults.
4. **The deviations are easy to see.** Anyone can follow them without being an electrical engineer:

| Row | Spec says (spec page) | Submittal says (page 1) | Verdict |
|---|---|---|---|
| R04 | 2.2.1.c SCCR 65,000 A (p.2) | 50,000 A rms symmetrical | DEVIATES (planted) |
| R05 | 2.2.2.2.a copper bus, silver-plated (p.3) | Tin-plated aluminum | DEVIATES (planted) |
| R14/R15 | 2.2.3.2/2.2.3.3 breakers 65,000 A at 480 V (p.3-4) | 50 kA at 480 V | DEVIATES (planted, same root cause) |
| R18 | 2.2.5.d(8) arc-energy reduction for >= 1200 A trip units (p.4) | Not included | DEVIATES (planted) |
| R01 | 2.2 NEMA PB 2 and UL 891 (p.2) | CSA C22.2 No. 31-18 only | DEVIATES, NOT_SURE also accepted (natural: it is a Canadian catalogue) |

5. **It is fast.** Two short PDFs take one engine call each, so a live run finishes quickly.
6. **It has one subtle catch.** R01 is a real fact about the real catalogue: it is CSA-certified with no UL 891 claim. Expect a judge to ask about it.

## Run order on stage
Run SB01 first: it is mostly green with clear reds. Then show **GN04** (Cummins standby-vs-prime). It uses an unmodified real PDF and finds that the "500 kW" set is only 455 kW at prime. Both cases are in the key, so the numbers shown on stage can be checked against `key.jsonl`.

**Do not show** the hidden cases (SB05, GN05, TX04) in the demo.

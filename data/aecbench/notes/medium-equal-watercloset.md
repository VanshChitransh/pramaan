# medium-equal-watercloset

## 1. Header
- Instance: medium-equal-watercloset | Project: WPL
- Spec: 22 42 13.13, manual pp 423-426
- Product: American Standard Madera FloWise 16-1/2" height elongated flushometer toilet (3043.001 / 3248.001 / 3249.001) + Selectronic flush valve + 5901 seat
- expected_determination: approved_as_noted | difficulty: medium | 1 GT finding (MET_WITH_NOTE)

## 2. Submittal
- American Standard package, 5 PDF pages: bowl spec sheet (M107/M108), Selectronic 1.6 gpf flush valve sheet (L113/L114), commercial seat sheet (M165).
- Text: pp1-2 clean but "To Be Specified" checkbox area interleaved; **p3-4 flush valve roughing drawings have a broken font (garbled text like "5:1*$"-8"5&3")**. Rendered p1 and p5: **no option checkboxes are ticked** (model, color, seat, flush valve all unselected).

## 3. Spec requirements relevant
2.1.A floor mounted, bottom outlet, top spud; 2.1.A.1.a BOD Kohler; 2.1.A.2.a ASME A112.19.2 + A112.19.5; b vitreous china; c siphon jet; d flushometer valve; e height per A117.1 as scheduled; f elongated; g 1.28/1.6 gpf; h NPS 1-1/2 top spud; i white.
2.2.A "Lever-Handle, Diaphragm Flushometer Valves": BOD per drawings or Gerber/Sloan/Zurn; ASSE 1037; 125 psig; check stop + backflow; brass; chrome; exposed; 1.28/1.6; inlet NPS 1; outlet NPS 1-1/4.
2.3.A seat: Kohler listed (not limited); Z124.5; plastic; commercial; elongated open front; self-sustaining hinge; noncorroding metal hinge; no cover; white.
Drawings p33 (P001) schedule WC-1: floor mount flush tank Kohler Highline K-3519-0 (1.0 GPF) - conflicts with spec (see approved instance notes).

## 4. Per GT finding
**F1: 2.1.A.1, basis of design manufacturer, MET_WITH_NOTE**
- Spec p423: "1. Basis-of-Design Product: Subject to compliance with requirements, provide product indicated on Drawings: a. Kohler Co."
- Submittal p1: "MADERA™ FloWise® 16-1/2" HEIGHT ELONGATED FLUSHOMETER TOILET ... © 2014 AS America Inc."
- Verdict: **AGREE.** Clause correct. Note the 2.1.A.1 language has no "or comparable product" (unlike 2.2.A.1), so a strict reviewer could call it a substitution requiring 01 60 00 approval; MET_WITH_NOTE is fine.

## 5. N/A

## 6. Missed issues (several real ones)
- **2.2.A flush valve type:** spec requires "Lever-Handle, Diaphragm Flushometer Valves"; submitted valve p3 is "Exposed, Battery Powered, Sensor Operated Selectronic™ ... Self-Cleaning Piston operation". Sensor/piston vs lever/diaphragm -> NOT_MET.
- **2.2.A.1 flush valve manufacturer:** American Standard is not among Gerber/Sloan/Zurn.
- **Unselected options:** no bowl model (top vs back spud 3249.001), seat, color, or valve checked - a reviewer would ask for designation (CANNOT_VERIFY for 2.1.A.2.h top spud selection).
- **2.3.A.6 self-sustaining hinge:** only "5901.100SS Same as 5901.100 with self-sustaining hinge"; base 5901.100 has "External check hinge"; nothing selected.
- **2.1.A.2.a ASME A112.19.5** not cited on bowl (valve lists ASSE 1037, A112.19.2).
- Seat Z124.5 not cited (2.3.A.2).
- Pressure rating: valve "Overall Range: 20-125 psi" meets 125 psig.

## 7. Mapping to our schema
- F1 -> COMPLIES + substitution/BOD flag.
- Our engine should additionally return DEVIATES on 2.2.A (lever/diaphragm) and NOT_SURE on option selections; these are not penalised by the verifier.

## 8. Recommendation
**USE** for the bowl (label F1 is correct, data in clean text), but our scoring should add the flush-valve deviation; GT recall set is incomplete. Garbled p3-4 text is a useful OCR-robustness test.

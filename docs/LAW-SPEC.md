# LAW-SPEC: France Rupture Conventionnelle Statutory Minimum Indemnity (Code du travail — 1/4 & 1/3 Month) (`fr-rupture-conv`)

## 1. Metadata & Effective Window
- **App Slug**: `fr-rupture-conv`
- **Jurisdiction**: France (FR — Service-Public.fr / Code du travail)
- **Statute / Scheme**: Code du travail Arts. L1237-13 & R1234-2 — Minimum Specific Indemnity Equal to Legal Dismissal Indemnity: 1/4 Monthly Reference Gross Salary per Year for First 10 Years + 1/3 Monthly Reference Gross Salary per Year Beyond 10 Years (Pro-Rated From Day 1; No 8-Month Minimum Seniority Floor); Reference Salary = max(12-Month Avg, 3-Month Avg)
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: EUR (€); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Service-Public.fr (Direction de l'information légale et administrative) | Rupture conventionnelle — Montant de l'indemnité spécifique (1/4 de mois jusqu'à 10 ans + 1/3 au-delà de 10 ans; prorata même < 8 mois) | https://www.service-public.fr/particuliers/vosdroits/F31539 |
| S2 | Légifrance | Code du travail — Articles L1237-13, R1234-2 & R1234-4 (Formule de calcul & salaire de référence max 12m/3m) | https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035652794 |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `avg12MonthGrossEur` | number | `> 0` | `3000` | Average gross monthly salary over last 12 months. |
| `avg3MonthGrossEur` | number | `>= 0` | `3000` | Average gross monthly salary over last 3 months (`refSalary = max(avg12, avg3)`). |
| `seniorityYears` | number | `>= 0` | `6` | Total continuous seniority in years (pro-rated for partial years even `< 8 months`). |

### 3.2 Core Statutory Constants (Code du travail Art. R1234-2, S1, S2)
1. **Reference Monthly Gross Salary (`S_ref`)**: `max(avg12MonthGrossEur, avg3MonthGrossEur)`.
2. **Tier 1 (`0 – 10 years`)**: **`1/4`** (`0.25`) of `S_ref` per year of seniority.
3. **Tier 2 (`> 10 years`)**: **`1/3`** of `S_ref` per year beyond 10 years.
4. **No 8-Month Minimum**: Unlike *licenciement*, *rupture conventionnelle* pays pro-rata even for `< 8 months` seniority.

### 3.3 Exact Calculation Algorithm
```text
sRef = max(avg12MonthGrossEur, avg3MonthGrossEur)
tier1 = min(seniorityYears, 10) * (sRef / 4)
tier2 = max(0, seniorityYears - 10) * (sRef / 3)
minIndemnityEur = round2(tier1 + tier2)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (6 months = 0.5 yr seniority at €3,000 ref -> pro-rated even < 8m: 0.5 × €750 = €375.00)**: `avg12MonthGrossEur=3000, avg3MonthGrossEur=3000, seniorityYears=0.5, minIndemnityEur=375` (S1).
2. **Case 2 (8 years seniority at €4,000 ref -> 8 × €1,000 = €8,000.00)**: `avg12MonthGrossEur=4000, avg3MonthGrossEur=4000, seniorityYears=8, minIndemnityEur=8000` (S1).
3. **Case 3 (10 years exact at €3,000 ref -> 10 × €750 = €7,500.00)**: `avg12MonthGrossEur=3000, avg3MonthGrossEur=3000, seniorityYears=10, minIndemnityEur=7500` (S1).
4. **Case 4 (16 years seniority at €3,000 ref -> 10 × €750 + 6 × €1,000 = €7,500 + €6,000 = €13,500.00)**: `avg12MonthGrossEur=3000, avg3MonthGrossEur=3000, seniorityYears=16, minIndemnityEur=13500` (S1, S2).
5. **Case 5 (Higher 3-month avg wins: 12m avg €3,000 vs 3m avg €3,600, 4 years -> uses €3,600 -> 4 × €900 = €3,600.00)**: `avg12MonthGrossEur=3000, avg3MonthGrossEur=3600, seniorityYears=4, minIndemnityEur=3600` (S2).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified France Code du travail rupture conventionnelle minimum indemnity (1/4 <=10y + 1/3 >10y, pro-rata <8m, max(12m,3m) reference salary) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T4-B5 FR | `verified-enacted-in-force` | MATCH (LOW): calc.js matches 2026 PASS/LFSS constants and all 5 rupture conventionnelle spot checks exactly. | S1, S2 |

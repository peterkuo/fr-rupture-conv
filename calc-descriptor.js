'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "fr-rupture-conv",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D",
    "E"
  ],
  "LAW_META": {
    "region": "FR",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Service-Public.fr / Légifrance (Code du travail Arts. L1234-9, R1234-2, R1234-4, L1237-13, L1237-14, R1231-1; LFSS 2026)",
    "officialUrl": "https://www.service-public.fr/particuliers/vosdroits/F31539",
    "timeZone": "Europe/Paris",
    "sources": [
      {
        "id": "S1",
        "authority": "Service-Public.fr",
        "title": "Rupture conventionnelle — Montant de l'indemnité spécifique",
        "url": "https://www.service-public.fr/particuliers/vosdroits/F31539"
      },
      {
        "id": "S2",
        "authority": "Légifrance",
        "title": "Code du travail — Articles L1237-13, R1234-2 & R1234-4",
        "url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035652794"
      }
    ],
    "assumptions": [
      "France métropolitaine CDI statutory floor only; Convention collective minimums may be higher.",
      "PASS 2026 = 48 060 EUR, CSG/CRDS = 9.7% on supra-legal share, LFSS 2026 employer contribution = 40% on SS-exempt share."
    ],
    "exclusions": [
      "Does not encode individual Conventions collectives.",
      "Alsace-Moselle extra 2 public holidays disclosed in Help text; mainland 11 public holidays modeled in calc.js timeline module."
    ]
  },
  "ruleSets": [
    {
      "id": "fr-rc-2026",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "fr2026"
    }
  ],
  "format": {
    "currency": "EUR",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "years",
      "type": "integer",
      "required": true,
      "min": "0",
      "max": "50",
      "default": "5",
      "privacy": "public",
      "label": "Seniority (years)"
    },
    {
      "id": "months",
      "type": "integer",
      "required": true,
      "min": "0",
      "max": "11",
      "default": "0",
      "privacy": "public",
      "label": "Extra months"
    },
    {
      "id": "refSalary",
      "type": "money",
      "required": false,
      "emptyValue": "0",
      "allowSpaceGrouping": true,
      "min": "0",
      "max": "9999999999",
      "default": "2500",
      "privacy": "public",
      "label": "Reference gross monthly salary (EUR)"
    },
    {
      "id": "negotiatedGross",
      "type": "money",
      "required": false,
      "emptyValue": "0",
      "allowSpaceGrouping": true,
      "min": "0",
      "max": "9999999999",
      "default": "",
      "privacy": "public",
      "label": "Negotiated payout (EUR, optional)"
    },
    {
      "id": "avg12",
      "type": "money",
      "required": false,
      "emptyValue": "0",
      "allowSpaceGrouping": true,
      "min": "0",
      "max": "9999999999",
      "default": "",
      "privacy": "public",
      "label": "12-month gross average (EUR/mo)"
    },
    {
      "id": "avg3",
      "type": "money",
      "required": false,
      "emptyValue": "0",
      "allowSpaceGrouping": true,
      "min": "0",
      "max": "9999999999",
      "default": "",
      "privacy": "public",
      "label": "3-month gross average (EUR/mo)"
    },
    {
      "id": "annualBonus",
      "type": "money",
      "required": false,
      "emptyValue": "0",
      "allowSpaceGrouping": true,
      "min": "0",
      "max": "9999999999",
      "default": "",
      "privacy": "public",
      "label": "Annual / exceptional bonuses over 12m (EUR)"
    }
  ],
  "params": {
    "fr2026": {
      "monthsPerYear": "12",
      "firstTierMaxMonths": "120",
      "firstTierWeightNum": "3",
      "secondTierWeightNum": "4",
      "commonWeightDen": "144",
      "shortSeniorityMaxMonths": "8",
      "ssExemptLimitMinor": "9612000",
      "irPassCapMinor": "28836000",
      "ssTotalLossThresholdMinor": "48060000",
      "csgCrdsRateNum": "97",
      "csgCrdsRateDen": "1000",
      "employerContribRateNum": "40",
      "employerContribRateDen": "100",
      "irHalfNum": "50",
      "irHalfDen": "100",
      "irAnnualMultiplier": "2"
    }
  },
  "nodes": [
    {
      "id": "yearsInMonths",
      "op": "math.mul",
      "args": [
        "$in.years",
        "$p.monthsPerYear"
      ],
      "errorField": "years"
    },
    {
      "id": "totalMonths",
      "op": "math.add",
      "args": [
        "$n.yearsInMonths",
        "$in.months"
      ],
      "errorField": "months"
    },
    {
      "id": "firstTenMonths",
      "op": "math.min",
      "args": [
        "$n.totalMonths",
        "$p.firstTierMaxMonths"
      ]
    },
    {
      "id": "rawBeyondMonths",
      "op": "math.sub",
      "args": [
        "$n.totalMonths",
        "$p.firstTierMaxMonths"
      ]
    },
    {
      "id": "beyondTenMonths",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawBeyondMonths"
      ]
    },
    {
      "id": "firstTierWeight",
      "op": "math.mul",
      "args": [
        "$n.firstTenMonths",
        "$p.firstTierWeightNum"
      ]
    },
    {
      "id": "beyondTierWeight",
      "op": "math.mul",
      "args": [
        "$n.beyondTenMonths",
        "$p.secondTierWeightNum"
      ]
    },
    {
      "id": "totalWeight144",
      "op": "math.add",
      "args": [
        "$n.firstTierWeight",
        "$n.beyondTierWeight"
      ]
    },
    {
      "id": "factorHundredScaled",
      "op": "math.mul",
      "args": [
        "$n.totalWeight144",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "totalFactorHundredths",
      "op": "math.divRound",
      "args": [
        "$n.factorHundredScaled",
        "$p.commonWeightDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "statutoryMinMinor",
      "op": "math.mulDivRound",
      "args": [
        "$in.refSalary",
        "$n.totalWeight144",
        "$p.commonWeightDen"
      ],
      "rounding": "HALF_UP",
      "errorField": "refSalary"
    },
    {
      "id": "hasMonths",
      "op": "logic.gt",
      "args": [
        "$n.totalMonths",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "under8Months",
      "op": "logic.lt",
      "args": [
        "$n.totalMonths",
        "$p.shortSeniorityMaxMonths"
      ]
    },
    {
      "id": "shortSeniority",
      "op": "logic.and",
      "args": [
        "$n.hasMonths",
        "$n.under8Months"
      ]
    },
    {
      "id": "hasNegotiated",
      "op": "logic.gt",
      "args": [
        "$in.negotiatedGross",
        {
          "minor": "0"
        }
      ],
      "errorField": "negotiatedGross"
    },
    {
      "id": "negLtStatutory",
      "op": "logic.lt",
      "args": [
        "$in.negotiatedGross",
        "$n.statutoryMinMinor"
      ]
    },
    {
      "id": "belowMinimum",
      "op": "logic.and",
      "args": [
        "$n.hasNegotiated",
        "$n.negLtStatutory"
      ]
    },
    {
      "id": "maxNegOrStat",
      "op": "math.max",
      "args": [
        "$in.negotiatedGross",
        "$n.statutoryMinMinor"
      ]
    },
    {
      "id": "effectiveGrossMinor",
      "op": "logic.if",
      "args": [
        "$n.hasNegotiated",
        "$n.maxNegOrStat",
        "$n.statutoryMinMinor"
      ]
    },
    {
      "id": "rawSupraLegal",
      "op": "math.sub",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.statutoryMinMinor"
      ]
    },
    {
      "id": "supraLegalMinor",
      "op": "math.max",
      "args": [
        {
          "minor": "0"
        },
        "$n.rawSupraLegal"
      ]
    },
    {
      "id": "exceeds10Pass",
      "op": "logic.gt",
      "args": [
        "$n.effectiveGrossMinor",
        "$p.ssTotalLossThresholdMinor"
      ]
    },
    {
      "id": "annualGrossProxy",
      "op": "math.mul",
      "args": [
        "$in.refSalary",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "irOption2Raw",
      "op": "math.mulDivRound",
      "args": [
        "$n.effectiveGrossMinor",
        "$p.irHalfNum",
        "$p.irHalfDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "irOption2",
      "op": "math.min",
      "args": [
        "$p.irPassCapMinor",
        "$n.irOption2Raw"
      ]
    },
    {
      "id": "irOption3Raw",
      "op": "math.mul",
      "args": [
        "$n.annualGrossProxy",
        "$p.irAnnualMultiplier"
      ]
    },
    {
      "id": "irOption3",
      "op": "math.min",
      "args": [
        "$p.irPassCapMinor",
        "$n.irOption3Raw"
      ]
    },
    {
      "id": "irMax23",
      "op": "math.max",
      "args": [
        "$n.irOption2",
        "$n.irOption3"
      ]
    },
    {
      "id": "irExemptLimitMinor",
      "op": "math.max",
      "args": [
        "$n.statutoryMinMinor",
        "$n.irMax23"
      ]
    },
    {
      "id": "rawTaxableIr",
      "op": "math.sub",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.irExemptLimitMinor"
      ]
    },
    {
      "id": "taxableIrMinor",
      "op": "math.max",
      "args": [
        {
          "minor": "0"
        },
        "$n.rawTaxableIr"
      ]
    },
    {
      "id": "ssLimitNormal",
      "op": "math.min",
      "args": [
        "$p.ssExemptLimitMinor",
        "$n.irExemptLimitMinor"
      ]
    },
    {
      "id": "ssExemptNormal",
      "op": "math.min",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.ssLimitNormal"
      ]
    },
    {
      "id": "ssExemptAmountMinor",
      "op": "logic.if",
      "args": [
        "$n.exceeds10Pass",
        {
          "minor": "0"
        },
        "$n.ssExemptNormal"
      ]
    },
    {
      "id": "exceeds2PassNormal",
      "op": "logic.gt",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.ssLimitNormal"
      ]
    },
    {
      "id": "exceeds2Pass",
      "op": "logic.if",
      "args": [
        "$n.exceeds10Pass",
        {
          "literal": true
        },
        "$n.exceeds2PassNormal"
      ]
    },
    {
      "id": "csgExemptLimitNormal",
      "op": "math.min",
      "args": [
        "$n.statutoryMinMinor",
        "$n.ssLimitNormal"
      ]
    },
    {
      "id": "csgBaseNormalRaw",
      "op": "math.sub",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.csgExemptLimitNormal"
      ]
    },
    {
      "id": "csgBaseNormal",
      "op": "math.max",
      "args": [
        {
          "minor": "0"
        },
        "$n.csgBaseNormalRaw"
      ]
    },
    {
      "id": "csgBase",
      "op": "logic.if",
      "args": [
        "$n.exceeds10Pass",
        "$n.effectiveGrossMinor",
        "$n.csgBaseNormal"
      ]
    },
    {
      "id": "csgCrdsMinor",
      "op": "math.mulDivRound",
      "args": [
        "$n.csgBase",
        "$p.csgCrdsRateNum",
        "$p.csgCrdsRateDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "rawSsTaxableExcess",
      "op": "math.sub",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.ssExemptAmountMinor"
      ]
    },
    {
      "id": "ssTaxableExcessMinor",
      "op": "math.max",
      "args": [
        {
          "minor": "0"
        },
        "$n.rawSsTaxableExcess"
      ]
    },
    {
      "id": "employerContrib40Minor",
      "op": "math.mulDivRound",
      "args": [
        "$n.ssExemptAmountMinor",
        "$p.employerContribRateNum",
        "$p.employerContribRateDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "rawNetBeforeIr",
      "op": "math.sub",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.csgCrdsMinor"
      ]
    },
    {
      "id": "estimatedNetBeforeIrMinor",
      "op": "math.max",
      "args": [
        {
          "minor": "0"
        },
        "$n.rawNetBeforeIr"
      ]
    },
    {
      "id": "estimatedEmployerTotalMinor",
      "op": "math.add",
      "args": [
        "$n.effectiveGrossMinor",
        "$n.employerContrib40Minor"
      ]
    },
    {
      "id": "bonusMonthlyMinor",
      "op": "math.divRound",
      "args": [
        "$in.annualBonus",
        "$p.monthsPerYear"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "refOpt12Minor",
      "op": "math.add",
      "args": [
        "$in.avg12",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "refOpt3Minor",
      "op": "math.add",
      "args": [
        "$in.avg3",
        "$n.bonusMonthlyMinor"
      ]
    },
    {
      "id": "refBestMinor",
      "op": "math.max",
      "args": [
        "$n.refOpt12Minor",
        "$n.refOpt3Minor"
      ]
    },
    {
      "id": "refBestIs12m",
      "op": "logic.gte",
      "args": [
        "$n.refOpt12Minor",
        "$n.refOpt3Minor"
      ]
    }
  ],
  "outputs": [
    {
      "id": "totalMonths",
      "ref": "$n.totalMonths",
      "type": "integer",
      "unit": "months"
    },
    {
      "id": "totalFactorHundredths",
      "ref": "$n.totalFactorHundredths",
      "type": "integer",
      "unit": "x0.01mo"
    },
    {
      "id": "statutoryMinMinor",
      "ref": "$n.statutoryMinMinor",
      "type": "money"
    },
    {
      "id": "shortSeniority",
      "ref": "$n.shortSeniority",
      "type": "boolean"
    },
    {
      "id": "hasNegotiated",
      "ref": "$n.hasNegotiated",
      "type": "boolean"
    },
    {
      "id": "belowMinimum",
      "ref": "$n.belowMinimum",
      "type": "boolean"
    },
    {
      "id": "effectiveGrossMinor",
      "ref": "$n.effectiveGrossMinor",
      "type": "money"
    },
    {
      "id": "supraLegalMinor",
      "ref": "$n.supraLegalMinor",
      "type": "money"
    },
    {
      "id": "irExemptLimitMinor",
      "ref": "$n.irExemptLimitMinor",
      "type": "money"
    },
    {
      "id": "taxableIrMinor",
      "ref": "$n.taxableIrMinor",
      "type": "money"
    },
    {
      "id": "ssExemptAmountMinor",
      "ref": "$n.ssExemptAmountMinor",
      "type": "money"
    },
    {
      "id": "ssTaxableExcessMinor",
      "ref": "$n.ssTaxableExcessMinor",
      "type": "money"
    },
    {
      "id": "csgCrdsMinor",
      "ref": "$n.csgCrdsMinor",
      "type": "money"
    },
    {
      "id": "employerContrib40Minor",
      "ref": "$n.employerContrib40Minor",
      "type": "money"
    },
    {
      "id": "estimatedNetBeforeIrMinor",
      "ref": "$n.estimatedNetBeforeIrMinor",
      "type": "money"
    },
    {
      "id": "estimatedEmployerTotalMinor",
      "ref": "$n.estimatedEmployerTotalMinor",
      "type": "money"
    },
    {
      "id": "exceeds2Pass",
      "ref": "$n.exceeds2Pass",
      "type": "boolean"
    },
    {
      "id": "exceeds10Pass",
      "ref": "$n.exceeds10Pass",
      "type": "boolean"
    },
    {
      "id": "refOpt12Minor",
      "ref": "$n.refOpt12Minor",
      "type": "money"
    },
    {
      "id": "refOpt3Minor",
      "ref": "$n.refOpt3Minor",
      "type": "money"
    },
    {
      "id": "refBestMinor",
      "ref": "$n.refBestMinor",
      "type": "money"
    },
    {
      "id": "refBestIs12m",
      "ref": "$n.refBestIs12m",
      "type": "boolean"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "kpi"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "advanced"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ]
  },
  "privacy": {
    "storage": "local",
    "share": "allowlist",
    "shareFields": [
      "years",
      "months",
      "refSalary",
      "negotiatedGross"
    ]
  },
  "oracles": {
    "required": [
      "FR-RC-S1-6M",
      "FR-RC-S1-8Y",
      "FR-RC-S1-10Y",
      "FR-RC-S2-16Y",
      "FR-RC-S2-REF3M",
      "FR-RC-15Y-ROUND",
      "FR-RC-SUPRA-LEGAL",
      "FR-RC-BELOW-MIN",
      "FR-RC-8M-BOUNDARY",
      "FR-RC-DEFAULT-5Y",
      "FR-RC-PASS2-EXCEED",
      "FR-RC-PASS10-EXCEED",
      "FR-RC-REF-BONUS",
      "FR-RC-SAMPLE-12Y6M"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ]
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));

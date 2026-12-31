'use strict';

// Resolve single-repo self-contained calculator-kit runtime & descriptor in both browser and Node.
function resolveCalcKitBundle() {
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  if (g.CalculatorKit && g.CalculatorDescriptor) {
    return { kit: g.CalculatorKit, descriptor: g.CalculatorDescriptor };
  }
  if (typeof require === 'function') {
    return {
      kit: require('./calc-kit.js'),
      descriptor: require('./calc-descriptor.js')
    };
  }
  throw new Error('calculator-kit bundle or descriptor not loaded');
}

const _ck = resolveCalcKitBundle();
const _ckKit = _ck.kit;
const _ckDescriptor = _ck.descriptor;
const _ckEngine = _ckKit.createCalculatorEngine(_ckDescriptor);

// Standard LAW_META export pinned to approved docs/LAW-SPEC.md (R130/R196).
const _lawMetaData = _ckDescriptor.LAW_META;
const LAW_META = Object.freeze({
  region: _lawMetaData.region,
  taxYear: _lawMetaData.taxYear,
  effectiveFrom: _lawMetaData.effectiveFrom,
  effectiveTo: _lawMetaData.effectiveTo,
  reviewDue: _lawMetaData.reviewDue,
  authority: _lawMetaData.authority,
  officialUrl: _lawMetaData.officialUrl,
  timeZone: _lawMetaData.timeZone
});

// French statutory constants (2026): Code du travail & LFSS 2026 (derived from descriptor params).
const _p2026 = _ckDescriptor.params.fr2026;
const CONSTANTS_2026 = Object.freeze({
  year: LAW_META.taxYear,
  PASS: 48060,
  SS_EXEMPT_LIMIT: Number(_p2026.ssExemptLimitMinor) / 100,          // 2 PASS = 96 120 €
  IR_PASS_CAP: Number(_p2026.irPassCapMinor) / 100,                   // 6 PASS = 288 360 €
  SS_TOTAL_LOSS_THRESHOLD: Number(_p2026.ssTotalLossThresholdMinor) / 100, // 10 PASS = 480 600 €
  CSG_CRDS_RATE: Number(_p2026.csgCrdsRateNum) / Number(_p2026.csgCrdsRateDen),
  EMPLOYER_CONTRIB_RATE: Number(_p2026.employerContribRateNum) / Number(_p2026.employerContribRateDen)
});

function minorToEuro(bigVal) {
  return _ckKit.toSafeIntegerOrThrow(bigVal) / 100;
}

function roundCents(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function clampInt(val, min, max) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function parseNonNegNumber(val) {
  if (val === '' || val === null || val === undefined) return 0;
  const n = Number(String(val).replace(',', '.').replace(/\s+/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toMoneyInputString(val) {
  if (val === '' || val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return '0';
    return val.toFixed(2).replace(/\.00$/, '');
  }
  const s = String(val).trim();
  if (!s) return '';
  const n = parseNonNegNumber(s);
  return n > 0 ? roundCents(n).toFixed(2).replace(/\.00$/, '') : '0';
}

// Compute best reference salary under Art. R1234-4 via exact calculator-kit BigInt DAG.
function computeReferenceSalary(avg12Raw, avg3Raw, annualBonusRaw) {
  const evalRes = _ckEngine.evaluate({
    years: '0',
    months: '0',
    refSalary: '0',
    negotiatedGross: '',
    avg12: toMoneyInputString(avg12Raw),
    avg3: toMoneyInputString(avg3Raw),
    annualBonus: toMoneyInputString(annualBonusRaw)
  }, { evaluationDate: LAW_META.effectiveFrom });

  if (!evalRes.actionsAllowed || !evalRes.snapshot) {
    return { opt12: 0, opt3: 0, best: 0, bestOption: '12m' };
  }
  const o = evalRes.snapshot.outputs;
  return {
    opt12: minorToEuro(o.refOpt12Minor),
    opt3: minorToEuro(o.refOpt3Minor),
    best: minorToEuro(o.refBestMinor),
    bestOption: o.refBestIs12m ? '12m' : '3m'
  };
}

// Compute completed years and months between two YYYY-MM-DD dates using calculator-kit UTC tenure helper.
function computeSeniorityFromDates(startISO, endISO) {
  const res = _ckKit.computeCompletedTenure(startISO, endISO, { feb29Policy: 'feb28' });
  if (res.status !== 'ok') return null;
  const yearsRaw = _ckKit.toSafeIntegerOrThrow(res.value.fullYears);
  const remMonths = _ckKit.toSafeIntegerOrThrow(res.value.remMonths);
  const totalMonths = _ckKit.toSafeIntegerOrThrow(res.value.fullMonths);
  return {
    years: Math.min(50, Math.max(0, yearsRaw)),
    months: Math.max(0, remMonths),
    totalMonths
  };
}

// Statutory minimum severance (Art. L1234-9, R1234-2, L1237-13) + 2026 social/tax estimates
// powered 100% by the exact BigInt calculator-kit DAG engine.
function computeSeverance(input) {
  const years = clampInt(input?.years ?? 0, 0, 50);
  const months = clampInt(input?.months ?? 0, 0, 11);
  const refSalary = parseNonNegNumber(input?.refSalary ?? 0);
  const negotiatedRaw = input?.negotiatedGross;
  const negStr = toMoneyInputString(negotiatedRaw);
  const negotiatedNum = negStr && Number(negStr) > 0 ? Number(negStr) : null;

  const evalRes = _ckEngine.evaluate({
    years: String(years),
    months: String(months),
    refSalary: toMoneyInputString(refSalary),
    negotiatedGross: negotiatedNum !== null ? negStr : ''
  }, { evaluationDate: LAW_META.effectiveFrom });

  if (!evalRes.actionsAllowed || !evalRes.snapshot) {
    throw new Error('Severance DAG evaluation failed: ' + (evalRes.reason || evalRes.status));
  }

  const o = evalRes.snapshot.outputs;
  const totalMonths = _ckKit.toSafeIntegerOrThrow(o.totalMonths);
  const seniorityYears = totalMonths / 12;
  const firstTenYears = Math.min(seniorityYears, 10);
  const beyondTenYears = Math.max(0, seniorityYears - 10);
  const firstTenFactor = firstTenYears * 0.25;
  const beyondTenFactor = beyondTenYears / 3;
  const totalFactor = firstTenFactor + beyondTenFactor;

  return {
    years,
    months,
    totalMonths,
    seniorityYears,
    firstTenYears,
    beyondTenYears,
    firstTenFactor,
    beyondTenFactor,
    totalFactor,
    totalFactorDisplay: _ckKit.toSafeIntegerOrThrow(o.totalFactorHundredths) / 100,
    refSalary: roundCents(refSalary),
    statutoryMin: minorToEuro(o.statutoryMinMinor),
    hasNegotiated: o.hasNegotiated,
    negotiatedInput: negotiatedNum,
    belowMinimum: o.belowMinimum,
    effectiveGross: minorToEuro(o.effectiveGrossMinor),
    supraLegal: minorToEuro(o.supraLegalMinor),
    csgCrdsAmount: minorToEuro(o.csgCrdsMinor),
    estimatedNetBeforeIR: minorToEuro(o.estimatedNetBeforeIrMinor),
    employerContrib40: minorToEuro(o.employerContrib40Minor),
    estimatedEmployerTotal: minorToEuro(o.estimatedEmployerTotalMinor),
    ssExemptAmount: minorToEuro(o.ssExemptAmountMinor),
    ssTaxableExcess: minorToEuro(o.ssTaxableExcessMinor),
    irExemptLimit: minorToEuro(o.irExemptLimitMinor),
    taxableIR: minorToEuro(o.taxableIrMinor),
    exceeds2Pass: o.exceeds2Pass,
    exceeds10Pass: o.exceeds10Pass
  };
}

// UTC date helpers (YYYY-MM-DD) for FR-specific TéléRC / DREETS timeline & 11 public holidays.
// (Upstream proposal filed to bring addCalendarDays/addWorkdays/Easter holidays into calculator-kit.)
function parseISODateUTC(iso) {
  const res = _ckKit.parseStrictIsoDate(iso);
  if (res.status !== 'ok') return null;
  return new Date(Date.UTC(res.value.year, res.value.month - 1, res.value.day));
}

function formatISODateUTC(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysUTC(dt, days) {
  return new Date(dt.getTime() + days * 86400000);
}

// Anonymous Gregorian Easter Sunday algorithm (valid for Gregorian calendar years)
function easterSundayUTC(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const holidayCache = new Map();
function getFrenchHolidays(year) {
  if (holidayCache.has(year)) return holidayCache.get(year);
  const easter = easterSundayUTC(year);
  const set = new Set([
    `${year}-01-01`,
    `${year}-05-01`,
    `${year}-05-08`,
    `${year}-07-14`,
    `${year}-08-15`,
    `${year}-11-01`,
    `${year}-11-11`,
    `${year}-12-25`,
    formatISODateUTC(addDaysUTC(easter, 1)),  // Lundi de Pâques
    formatISODateUTC(addDaysUTC(easter, 39)), // Ascension
    formatISODateUTC(addDaysUTC(easter, 50))  // Lundi de Pentecôte
  ]);
  holidayCache.set(year, set);
  return set;
}

function isFrenchHoliday(dt) {
  return getFrenchHolidays(dt.getUTCFullYear()).has(formatISODateUTC(dt));
}

function isJourOuvrable(dt) {
  const dow = dt.getUTCDay();
  return dow !== 0 && !isFrenchHoliday(dt);
}

// Art. R1231-1: deadline expiring on Saturday (6), Sunday (0), or public holiday extends to next working weekday
function extendR1231(dt) {
  let cur = dt;
  let shifted = 0;
  while (cur.getUTCDay() === 0 || cur.getUTCDay() === 6 || isFrenchHoliday(cur)) {
    cur = addDaysUTC(cur, 1);
    shifted++;
  }
  return { date: cur, shifted };
}

// Compute full TéléRC / DREETS timeline from signature date (YYYY-MM-DD)
function computeTimeline(signatureISO) {
  const sig = parseISODateUTC(signatureISO);
  if (!sig) return null;

  // 15 calendar days starting the day after signature (Art. L1237-13)
  const retractStart = addDaysUTC(sig, 1);
  const retractRawEnd = addDaysUTC(sig, 15);
  const retractExt = extendR1231(retractRawEnd);
  const retractEnd = retractExt.date;

  // Earliest submission to DREETS via TéléRC: day after end of cooling-off
  const earliestSend = addDaysUTC(retractEnd, 1);

  // DREETS 15 working days (jours ouvrables) starting the day after receipt (Art. L1237-14)
  let cursor = earliestSend;
  let counted = 0;
  let dreets15 = cursor;
  while (counted < 15) {
    cursor = addDaysUTC(cursor, 1);
    if (isJourOuvrable(cursor)) {
      counted++;
      dreets15 = cursor;
    }
  }
  const dreetsExt = extendR1231(dreets15);
  const homologationDate = dreetsExt.date;

  // Contract can end at earliest the day after homologation (Art. L1237-14)
  const earliestContractEnd = addDaysUTC(homologationDate, 1);
  const totalCalendarDays = Math.round((earliestContractEnd.getTime() - sig.getTime()) / 86400000);

  return {
    signatureDate: formatISODateUTC(sig),
    retractStart: formatISODateUTC(retractStart),
    retractRawEnd: formatISODateUTC(retractRawEnd),
    retractEnd: formatISODateUTC(retractEnd),
    retractExtendedDays: retractExt.shifted,
    earliestSend: formatISODateUTC(earliestSend),
    homologationRaw: formatISODateUTC(dreets15),
    homologationDate: formatISODateUTC(homologationDate),
    homologationExtendedDays: dreetsExt.shifted,
    earliestContractEnd: formatISODateUTC(earliestContractEnd),
    totalCalendarDays
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    CONSTANTS_2026,
    roundCents,
    computeReferenceSalary,
    computeSeniorityFromDates,
    computeSeverance,
    parseISODateUTC,
    formatISODateUTC,
    getFrenchHolidays,
    computeTimeline
  };
}

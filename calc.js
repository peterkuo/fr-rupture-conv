'use strict';

// French statutory constants (2026): Code du travail & LFSS 2026
const CONSTANTS_2026 = Object.freeze({
  year: 2026,
  PASS: 48060,
  SS_EXEMPT_LIMIT: 96120,          // 2 PASS
  IR_PASS_CAP: 288360,             // 6 PASS
  SS_TOTAL_LOSS_THRESHOLD: 480600, // 10 PASS
  CSG_CRDS_RATE: 0.097,            // 9.2% CSG + 0.5% CRDS
  EMPLOYER_CONTRIB_RATE: 0.40      // LFSS 2026: 40% contribution patronale
});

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

// Compute best reference salary under Art. R1234-4: max(12m average, 3m average + bonus/12)
function computeReferenceSalary(avg12Raw, avg3Raw, annualBonusRaw) {
  const avg12 = parseNonNegNumber(avg12Raw);
  const avg3 = parseNonNegNumber(avg3Raw);
  const annualBonus = parseNonNegNumber(annualBonusRaw);
  const opt12 = roundCents(avg12);
  const opt3 = roundCents(avg3 + annualBonus / 12);
  const best = Math.max(opt12, opt3);
  const bestOption = opt12 >= opt3 ? '12m' : '3m';
  return { opt12, opt3, best, bestOption };
}

// Compute completed years and months between two YYYY-MM-DD dates (inclusive of full months)
function computeSeniorityFromDates(startISO, endISO) {
  const s = parseISODateUTC(startISO);
  const e = parseISODateUTC(endISO);
  if (!s || !e || e.getTime() < s.getTime()) return null;
  let years = e.getUTCFullYear() - s.getUTCFullYear();
  let months = e.getUTCMonth() - s.getUTCMonth();
  let days = e.getUTCDate() - s.getUTCDate();
  if (days < 0) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const totalMonths = years * 12 + months;
  return {
    years: Math.min(50, Math.max(0, years)),
    months: Math.max(0, months),
    totalMonths
  };
}

// Statutory minimum severance (Art. L1234-9, R1234-2, L1237-13) + 2026 social/tax estimates
function computeSeverance(input) {
  const years = clampInt(input?.years ?? 0, 0, 50);
  const months = clampInt(input?.months ?? 0, 0, 11);
  const refSalary = parseNonNegNumber(input?.refSalary ?? 0);
  const negotiatedRaw = input?.negotiatedGross;
  const hasNegotiated = negotiatedRaw !== '' && negotiatedRaw !== null && negotiatedRaw !== undefined && Number.isFinite(Number(String(negotiatedRaw).replace(',', '.'))) && Number(String(negotiatedRaw).replace(',', '.')) > 0;
  const negotiatedInput = hasNegotiated ? parseNonNegNumber(negotiatedRaw) : null;

  const seniorityYears = years + months / 12;
  const firstTenYears = Math.min(seniorityYears, 10);
  const beyondTenYears = Math.max(0, seniorityYears - 10);
  const firstTenFactor = firstTenYears * 0.25;
  const beyondTenFactor = beyondTenYears / 3;
  const totalFactor = firstTenFactor + beyondTenFactor;

  const statutoryMin = roundCents(totalFactor * refSalary);
  const belowMinimum = hasNegotiated && negotiatedInput < statutoryMin;
  const effectiveGross = hasNegotiated ? Math.max(negotiatedInput, statutoryMin) : statutoryMin;
  const supraLegal = Math.max(0, roundCents(effectiveGross - statutoryMin));

  const { SS_EXEMPT_LIMIT, IR_PASS_CAP, SS_TOTAL_LOSS_THRESHOLD, CSG_CRDS_RATE, EMPLOYER_CONTRIB_RATE } = CONSTANTS_2026;
  const exceeds10Pass = effectiveGross > SS_TOTAL_LOSS_THRESHOLD;

  // IR exemption limit (Art. 80 duodecies CGI): max(legal, 50% indemnity, 2x prior annual gross), last two capped at 6 PASS
  const annualGrossProxy = refSalary * 12;
  const irOption2 = Math.min(IR_PASS_CAP, roundCents(effectiveGross * 0.5));
  const irOption3 = Math.min(IR_PASS_CAP, roundCents(annualGrossProxy * 2));
  const irExemptLimit = Math.max(statutoryMin, irOption2, irOption3);
  const taxableIR = Math.max(0, roundCents(effectiveGross - irExemptLimit));

  // Social security & CSG/CRDS
  let ssExemptAmount = 0;
  let csgCrdsAmount = 0;
  let exceeds2Pass = false;

  if (exceeds10Pass) {
    ssExemptAmount = 0;
    exceeds2Pass = true;
    csgCrdsAmount = roundCents(effectiveGross * CSG_CRDS_RATE);
  } else {
    const ssLimit = Math.min(SS_EXEMPT_LIMIT, irExemptLimit);
    ssExemptAmount = Math.min(effectiveGross, ssLimit);
    exceeds2Pass = effectiveGross > ssLimit;
    const csgExemptLimit = Math.min(statutoryMin, ssLimit);
    const csgBase = Math.max(0, roundCents(effectiveGross - csgExemptLimit));
    csgCrdsAmount = roundCents(csgBase * CSG_CRDS_RATE);
  }

  const ssTaxableExcess = Math.max(0, roundCents(effectiveGross - ssExemptAmount));
  const employerContrib40 = roundCents(ssExemptAmount * EMPLOYER_CONTRIB_RATE);
  const estimatedNetBeforeIR = Math.max(0, roundCents(effectiveGross - csgCrdsAmount));
  const estimatedEmployerTotal = roundCents(effectiveGross + employerContrib40);

  return {
    years,
    months,
    totalMonths: years * 12 + months,
    seniorityYears,
    firstTenYears,
    beyondTenYears,
    firstTenFactor,
    beyondTenFactor,
    totalFactor,
    refSalary,
    statutoryMin,
    hasNegotiated,
    negotiatedInput,
    belowMinimum,
    effectiveGross,
    supraLegal,
    csgCrdsAmount,
    estimatedNetBeforeIR,
    employerContrib40,
    estimatedEmployerTotal,
    ssExemptAmount,
    ssTaxableExcess,
    irExemptLimit,
    taxableIR,
    exceeds2Pass,
    exceeds10Pass
  };
}

// UTC date helpers (YYYY-MM-DD) to eliminate timezone and DST drift
function parseISODateUTC(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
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
  // If earliestSend falls on Sunday or holiday, TéléRC receipt/start aligns cleanly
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

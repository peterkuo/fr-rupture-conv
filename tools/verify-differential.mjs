// Three-way shadow differential testing (Legacy HEAD:calc.js x calculator-kit x Independent Oracle),
// property invariants, metamorphic tests, date tenure diff, and bidirectional v1<->v2 rollback drill.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);
const ck = require('../calc-kit.js');
const descriptor = require('../calc-descriptor.js');
const oracleDoc = JSON.parse(readFileSync(resolve(here, 'oracles/index.json'), 'utf8'));
const engine = ck.createCalculatorEngine(descriptor);

// Load immutable legacy engine directly from git HEAD:calc.js (zero copy drift)
const legacySrc = execFileSync('git', ['show', 'HEAD:calc.js'], {
  cwd: appDir,
  encoding: 'utf8',
  maxBuffer: 4 * 1024 * 1024
});
const legacyMod = { exports: {} };
runInNewContext(legacySrc, { module: legacyMod, exports: legacyMod.exports });
const legacy = legacyMod.exports;

// Seeded PRNG (mulberry32)
function makePrng(seed = 20270101) {
  let state = seed >>> 0;
  return {
    u32() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    },
    int(min, max) {
      return min + (this.u32() % (max - min + 1));
    }
  };
}

function eurToMinor(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100);
}

function runLegacy(inp) {
  const s = legacy.computeSeverance({
    years: inp.years,
    months: inp.months,
    refSalary: inp.refSalary,
    negotiatedGross: inp.negotiatedGross
  });
  const r = legacy.computeReferenceSalary(inp.avg12 || '', inp.avg3 || '', inp.annualBonus || '');
  return {
    totalMonths: String(s.totalMonths),
    statutoryMinMinor: String(eurToMinor(s.statutoryMin)),
    shortSeniority: s.totalMonths > 0 && s.totalMonths < 8,
    hasNegotiated: s.hasNegotiated,
    belowMinimum: s.belowMinimum,
    effectiveGrossMinor: String(eurToMinor(s.effectiveGross)),
    supraLegalMinor: String(eurToMinor(s.supraLegal)),
    irExemptLimitMinor: String(eurToMinor(s.irExemptLimit)),
    taxableIrMinor: String(eurToMinor(s.taxableIR)),
    ssExemptAmountMinor: String(eurToMinor(s.ssExemptAmount)),
    ssTaxableExcessMinor: String(eurToMinor(s.ssTaxableExcess)),
    csgCrdsMinor: String(eurToMinor(s.csgCrdsAmount)),
    employerContrib40Minor: String(eurToMinor(s.employerContrib40)),
    estimatedNetBeforeIrMinor: String(eurToMinor(s.estimatedNetBeforeIR)),
    estimatedEmployerTotalMinor: String(eurToMinor(s.estimatedEmployerTotal)),
    exceeds2Pass: s.exceeds2Pass,
    exceeds10Pass: s.exceeds10Pass,
    refOpt12Minor: String(eurToMinor(r.opt12)),
    refOpt3Minor: String(eurToMinor(r.opt3)),
    refBestMinor: String(eurToMinor(r.best)),
    refBestIs12m: r.bestOption === '12m'
  };
}

function runKit(inp) {
  const res = engine.evaluate({
    years: String(inp.years),
    months: String(inp.months),
    refSalary: String(inp.refSalary ?? ''),
    negotiatedGross: String(inp.negotiatedGross ?? ''),
    avg12: String(inp.avg12 ?? ''),
    avg3: String(inp.avg3 ?? ''),
    annualBonus: String(inp.annualBonus ?? '')
  }, { evaluationDate: '2026-06-15' });
  assert.equal(res.actionsAllowed, true, `Kit rejected valid input: ${JSON.stringify(inp)} (${res.reason})`);
  const o = res.snapshot.outputs;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    out[k] = typeof v === 'bigint' ? v.toString() : v;
  }
  return out;
}

// Pure exact rational reference (independent BigInt check against float legacy rounding drift)
function exactReferenceRational(inp) {
  const y = BigInt(inp.years);
  const m = BigInt(inp.months);
  const totalMonths = y * 12n + m;
  const first = totalMonths < 120n ? totalMonths : 120n;
  const beyond = totalMonths > 120n ? totalMonths - 120n : 0n;
  const parseM = s => {
    if (s === '' || s === null || s === undefined) return 0n;
    return ck.parseStrictInputNumber(String(s), { digits: 2, decimal: '.', group: ',', signed: false }).value ?? 0n;
  };
  const sal = parseM(inp.refSalary);
  const neg = parseM(inp.negotiatedGross);
  const statMin = ck.divRoundBigInt((first * 3n + beyond * 4n) * sal, 144n, 'HALF_UP');
  const hasNeg = neg > 0n;
  const effGross = hasNeg ? (neg > statMin ? neg : statMin) : statMin;
  const supra = effGross > statMin ? effGross - statMin : 0n;
  const exceeds10 = effGross > 48060000n;
  const ir2Raw = ck.divRoundBigInt(effGross * 50n, 100n, 'HALF_UP');
  const ir2 = ir2Raw < 28836000n ? ir2Raw : 28836000n;
  const ir3Raw = sal * 24n;
  const ir3 = ir3Raw < 28836000n ? ir3Raw : 28836000n;
  let irExempt = statMin;
  if (ir2 > irExempt) irExempt = ir2;
  if (ir3 > irExempt) irExempt = ir3;
  const ssLimit = irExempt < 9612000n ? irExempt : 9612000n;
  const ssExempt = exceeds10 ? 0n : (effGross < ssLimit ? effGross : ssLimit);
  const csgBase = exceeds10 ? effGross : (effGross > (statMin < ssLimit ? statMin : ssLimit) ? effGross - (statMin < ssLimit ? statMin : ssLimit) : 0n);
  const csg = ck.divRoundBigInt(csgBase * 97n, 1000n, 'HALF_UP');
  const emp40 = ck.divRoundBigInt(ssExempt * 40n, 100n, 'HALF_UP');
  const taxableIr = effGross > irExempt ? effGross - irExempt : 0n;
  const ssTaxExcess = effGross > ssExempt ? effGross - ssExempt : 0n;
  const avg12 = parseM(inp.avg12);
  const avg3 = parseM(inp.avg3);
  const bonus = parseM(inp.annualBonus);
  const bonusM = ck.divRoundBigInt(bonus, 12n, 'HALF_UP');
  const refOpt3 = avg3 + bonusM;
  const refBest = avg12 >= refOpt3 ? avg12 : refOpt3;
  return {
    statutoryMinMinor: statMin.toString(),
    effectiveGrossMinor: effGross.toString(),
    supraLegalMinor: supra.toString(),
    irExemptLimitMinor: irExempt.toString(),
    taxableIrMinor: taxableIr.toString(),
    ssExemptAmountMinor: ssExempt.toString(),
    ssTaxableExcessMinor: ssTaxExcess.toString(),
    csgCrdsMinor: csg.toString(),
    employerContrib40Minor: emp40.toString(),
    estimatedNetBeforeIrMinor: (effGross - csg).toString(),
    estimatedEmployerTotalMinor: (effGross + emp40).toString(),
    refOpt12Minor: avg12.toString(),
    refOpt3Minor: refOpt3.toString(),
    refBestMinor: refBest.toString(),
    refBestIs12m: avg12 >= refOpt3
  };
}

// 1. Build 2,000 synthetic test cases
const prng = makePrng(20270101);
const cases = [];

// All declared independent Oracle cases first
for (const oc of oracleDoc.cases) {
  cases.push({ id: oc.id, bucket: 'oracle', input: oc.input, oracleExpected: oc.expected });
}

// Edge / threshold cases (PASS boundaries, 0/7/8m, 9y11m/10y/10y1m, 50y11m, half-cent cases)
const edgeInputs = [
  { years: 0, months: 0, refSalary: '0', negotiatedGross: '' },
  { years: 0, months: 0, refSalary: '2500', negotiatedGross: '' },
  { years: 0, months: 1, refSalary: '1801.83', negotiatedGross: '' },
  { years: 0, months: 7, refSalary: '3000', negotiatedGross: '' },
  { years: 0, months: 8, refSalary: '3000', negotiatedGross: '' },
  { years: 9, months: 11, refSalary: '3000', negotiatedGross: '' },
  { years: 10, months: 0, refSalary: '3000', negotiatedGross: '' },
  { years: 10, months: 1, refSalary: '3000', negotiatedGross: '' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '96119.99' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '96120' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '96120.01' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '288360' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '480599.99' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '480600' },
  { years: 10, months: 0, refSalary: '10000', negotiatedGross: '480600.01' },
  { years: 50, months: 11, refSalary: '12000', negotiatedGross: '600000' },
  { years: 10, months: 0, refSalary: '3000', negotiatedGross: '', avg12: '3000', avg3: '3000', annualBonus: '0' },
  { years: 10, months: 0, refSalary: '3000', negotiatedGross: '', avg12: '3000', avg3: '2999.99', annualBonus: '0.12' }
];
edgeInputs.forEach((input, i) => cases.push({ id: `edge-${i}`, bucket: 'edge', input }));

// Random valid cases up to 2,000 total
while (cases.length < 2000) {
  const mode = prng.int(0, 19);
  const years = mode < 4 ? prng.int(0, 1) : (mode < 9 ? prng.int(8, 12) : prng.int(0, 50));
  const months = prng.int(0, 11);
  const salCents = mode === 18 ? prng.int(1000000, 3000000) : prng.int(0, 1500000);
  const refSalary = (salCents / 100).toFixed(2).replace(/\.00$/, '');
  const hasNeg = prng.int(0, 2) !== 0;
  let negotiatedGross = '';
  if (hasNeg) {
    const negCents = mode === 19 ? prng.int(47900000, 48200000) : prng.int(1, 60000000);
    negotiatedGross = (negCents / 100).toFixed(2).replace(/\.00$/, '');
  }
  const hasRef = prng.int(0, 3) === 0;
  const avg12 = hasRef ? (prng.int(0, 1500000) / 100).toFixed(2).replace(/\.00$/, '') : '';
  const avg3 = hasRef ? (prng.int(0, 1500000) / 100).toFixed(2).replace(/\.00$/, '') : '';
  const annualBonus = hasRef ? (prng.int(0, 2000000) / 100).toFixed(2).replace(/\.00$/, '') : '';
  cases.push({
    id: `rand-${cases.length}`,
    bucket: 'random',
    input: { years, months, refSalary, negotiatedGross, avg12, avg3, annualBonus }
  });
}

let oraclePassed = 0;
let exactDualMatched = 0;
const legacyFloatCorrected = [];
const kitRegressions = [];
const unresolved = [];
let invariantsChecked = 0;

for (const c of cases) {
  const leg = runLegacy(c.input);
  const kit = runKit(c.input);
  const ref = exactReferenceRational(c.input);

  // Check declared independent Oracles
  if (c.oracleExpected) {
    for (const [k, want] of Object.entries(c.oracleExpected)) {
      assert.equal(kit[k], want, `Oracle ${c.id} mismatch on ${k}: got ${kit[k]}, want ${want}`);
    }
    oraclePassed++;
  }

  // Check exact BigInt reference parity (kit MUST match exact rational 100%)
  for (const [k, want] of Object.entries(ref)) {
    if (kit[k] !== want) {
      kitRegressions.push({ id: c.id, field: k, input: c.input, kit: kit[k], ref: want });
    }
  }

  // Compare Legacy vs Kit on all fields
  const diffs = [];
  for (const k of Object.keys(kit)) {
    if (k === 'totalFactorHundredths') continue;
    if (leg[k] !== kit[k]) {
      diffs.push({ field: k, legacy: leg[k], kit: kit[k], ref: ref[k] });
    }
  }
  if (diffs.length === 0) {
    exactDualMatched++;
  } else {
    // Verify whether every diff is strictly a legacy IEEE-754 float rounding error (kit === exact BigInt ref)
    const allLegacyFloatDrift = diffs.every(d => ref[d.field] !== undefined && d.kit === ref[d.field] && d.legacy !== ref[d.field]);
    if (allLegacyFloatDrift) {
      legacyFloatCorrected.push({ id: c.id, input: c.input, diffs });
    } else {
      unresolved.push({ id: c.id, input: c.input, diffs });
    }
  }

  // Property invariants
  const eff = BigInt(kit.effectiveGrossMinor);
  const stat = BigInt(kit.statutoryMinMinor);
  const supra = BigInt(kit.supraLegalMinor);
  const csg = BigInt(kit.csgCrdsMinor);
  const net = BigInt(kit.estimatedNetBeforeIrMinor);
  const emp40 = BigInt(kit.employerContrib40Minor);
  const empTot = BigInt(kit.estimatedEmployerTotalMinor);
  const ssEx = BigInt(kit.ssExemptAmountMinor);
  const ssTax = BigInt(kit.ssTaxableExcessMinor);

  assert.equal(eff >= stat, true, `Invariant eff>=stat failed on ${c.id}`);
  assert.equal(eff, stat + supra, `Invariant eff=stat+supra failed on ${c.id}`);
  assert.equal(net + csg, eff, `Invariant net+csg=eff failed on ${c.id}`);
  assert.equal(empTot, eff + emp40, `Invariant empTot=eff+emp40 failed on ${c.id}`);
  assert.equal(ssEx + ssTax, eff, `Invariant ssEx+ssTax=eff failed on ${c.id}`);
  invariantsChecked += 5;
}

// 2. Metamorphic tests
const baseM = runKit({ years: 8, months: 3, refSalary: '3200', negotiatedGross: '', avg12: '2800', avg3: '3400', annualBonus: '0' });
const swapM = runKit({ years: 8, months: 3, refSalary: '3200', negotiatedGross: '', avg12: '3400', avg3: '2800', annualBonus: '0' });
assert.equal(baseM.refBestMinor, swapM.refBestMinor, 'Metamorphic swap avg12/avg3 failed');
const plus1y = runKit({ years: 9, months: 3, refSalary: '3200', negotiatedGross: '' });
assert.ok(BigInt(plus1y.statutoryMinMinor) > BigInt(baseM.statutoryMinMinor), 'Metamorphic monotonicity years+1 failed');
const doubled = runKit({ years: 8, months: 0, refSalary: '4000', negotiatedGross: '' });
const single = runKit({ years: 8, months: 0, refSalary: '2000', negotiatedGross: '' });
assert.equal(BigInt(doubled.statutoryMinMinor), BigInt(single.statutoryMinMinor) * 2n, 'Metamorphic 2x salary scaling failed');

// 3. Date tenure diff (legacy computeSeniorityFromDates vs calculator-kit computeCompletedTenure)
const datePairs = [
  ['2020-01-15', '2025-07-15'],
  ['2020-02-29', '2021-02-28'],
  ['2021-01-31', '2021-02-28'],
  ['2024-02-29', '2028-02-29'],
  ['2025-12-31', '2026-01-31']
];
const dateDiffs = [];
for (const [s, e] of datePairs) {
  const lRes = legacy.computeSeniorityFromDates(s, e);
  const kRes = ck.computeCompletedTenure(s, e, { feb29Policy: 'feb28' });
  assert.equal(kRes.status, 'ok');
  const kNorm = { years: Number(kRes.value.fullYears), months: Number(kRes.value.remMonths), totalMonths: Number(kRes.value.fullMonths) };
  if (JSON.stringify(lRes) !== JSON.stringify(kNorm)) {
    dateDiffs.push({ start: s, end: e, legacy: lRes, kit: kNorm });
  }
}

// 4. Bidirectional v1 <-> v2 migration, rollback & cross-tab conflict drill
function makeMemoryAdapter(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    get: k => (m.has(k) ? m.get(k) : null),
    set: (k, v) => { m.set(k, String(v)); return true; },
    remove: k => { m.delete(k); return true; },
    dump: () => Object.fromEntries(m.entries())
  };
}
const validateV2 = o => Boolean(
  o && o.schemaVersion === 2 && Number.isInteger(o.years) && Number.isInteger(o.months) &&
  typeof o.salary === 'string' && typeof o.negotiated === 'string' && ck.parseStrictIsoDate(o.signatureDate).status === 'ok'
);
const t1to2 = v1 => ({ ...v1, schemaVersion: 2 });
const p2to1 = v2 => ({
  lossless: true,
  v1State: {
    schemaVersion: 1,
    years: v2.years, months: v2.months, salary: v2.salary, negotiated: v2.negotiated,
    signatureDate: v2.signatureDate, avg12: v2.avg12, avg3: v2.avg3, bonus: v2.bonus
  }
});
const v1Seed = {
  schemaVersion: 1, years: 7, months: 4, salary: '3100', negotiated: '9000',
  signatureDate: '2026-05-10', avg12: '3000', avg3: '3100', bonus: '1200'
};
const adapter = makeMemoryAdapter({ 'fr-rupture-conv.state.v1': JSON.stringify(v1Seed) });
const s1 = ck.createRevisionSafeStorage({
  appId: 'fr-rupture-conv',
  defaultState: { schemaVersion: 2, years: 5, months: 0, salary: '2500', negotiated: '', signatureDate: '2026-01-01', avg12: '', avg3: '', bonus: '' },
  validateV2, transformV1ToV2: t1to2, projectV2ToV1: p2to1, adapter
});
const load1 = s1.load();
assert.equal(load1.status, 'migrated-v1-to-v2');
assert.equal(load1.state.years, 7);
assert.equal(load1.state.negotiated, '9000');

// Edit in v2 and verify mirror back to v1
const updatedV2 = { ...load1.state, years: 12, months: 6, salary: '3500' };
const save1 = s1.save(updatedV2);
assert.equal(save1.saved, true);
assert.equal(save1.mirrorSaved, true);

// Simulate rollback to v1 (remove v2, edit v1, then re-upgrade)
const v1AfterRollback = JSON.parse(adapter.get('fr-rupture-conv.state.v1'));
assert.equal(v1AfterRollback.years, 12);
assert.equal(v1AfterRollback.salary, '3500');
adapter.remove('fr-rupture-conv.state.v2');
adapter.set('fr-rupture-conv.state.v1', JSON.stringify({ ...v1AfterRollback, negotiated: '15000' }));

const s2 = ck.createRevisionSafeStorage({
  appId: 'fr-rupture-conv',
  defaultState: { schemaVersion: 2, years: 5, months: 0, salary: '2500', negotiated: '', signatureDate: '2026-01-01', avg12: '', avg3: '', bonus: '' },
  validateV2, transformV1ToV2: t1to2, projectV2ToV1: p2to1, adapter
});
const load2 = s2.load();
assert.equal(load2.status, 'migrated-v1-to-v2');
assert.equal(load2.state.years, 12);
assert.equal(load2.state.negotiated, '15000');

// Cross-tab conflict check (s1 tries stale save after s2 upgraded)
const staleSave = s1.save({ ...updatedV2, years: 1 });
assert.equal(staleSave.conflict, true);
assert.equal(JSON.parse(adapter.get('fr-rupture-conv.state.v2')).years, 12);

// Corrupt v2 preserved untouched
const corruptAdapter = makeMemoryAdapter({
  'fr-rupture-conv.state.v1': JSON.stringify(v1Seed),
  'fr-rupture-conv.state.v2': '{corrupt'
});
const sCorrupt = ck.createRevisionSafeStorage({
  appId: 'fr-rupture-conv',
  defaultState: { schemaVersion: 2, years: 5, months: 0, salary: '2500', negotiated: '', signatureDate: '2026-01-01', avg12: '', avg3: '', bonus: '' },
  validateV2, transformV1ToV2: t1to2, projectV2ToV1: p2to1, adapter: corruptAdapter
});
const corruptLoad = sCorrupt.load();
assert.equal(corruptLoad.needsRecovery, true);
assert.equal(corruptAdapter.get('fr-rupture-conv.state.v2'), '{corrupt');

assert.equal(kitRegressions.length, 0, `Kit regressions found: ${JSON.stringify(kitRegressions.slice(0, 3))}`);
assert.equal(unresolved.length, 0, `Unresolved diffs found: ${JSON.stringify(unresolved.slice(0, 3))}`);

console.log(JSON.stringify({
  ok: true,
  totalCases: cases.length,
  oraclePassed,
  exactDualMatched,
  legacyFloatCorrectedCount: legacyFloatCorrected.length,
  legacyFloatSamples: legacyFloatCorrected.slice(0, 5),
  kitRegressions: kitRegressions.length,
  unresolved: unresolved.length,
  invariantsChecked,
  metamorphicPassed: 3,
  dateTenureDiffs: dateDiffs,
  migrationRollbackAndConflict: 'PASS'
}, null, 2));

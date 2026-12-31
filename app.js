'use strict';

const el = id => document.getElementById(id);
const STORAGE_KEY_LANG = 'fr-rupture-conv.language';
const STORAGE_KEY_STATE = 'fr-rupture-conv.state.v1';
const STORAGE_KEY_STATE_V2 = 'fr-rupture-conv.state.v2';

const ck = CalculatorKit;
const ckDescriptor = CalculatorDescriptor;
const ckEngine = ck.createCalculatorEngine(ckDescriptor);

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastMsg = el('toastMsg');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let undoSnapshot = null;
let storageConflictBanner = false;

window.addEventListener('error', () => {
  showToast('Unexpected error. Reset inputs if needed.', 3500);
});
window.addEventListener('unhandledrejection', () => {
  showToast('Unexpected error. Reset inputs if needed.', 3500);
});

function showToast(message, durationMs = 1800, onUndo = null) {
  if (!toast || !toastMsg) return;
  clearTimeout(toastTimer);
  toastMsg.textContent = String(message ?? '');
  if (toastUndo) {
    if (onUndo) {
      toastUndo.hidden = false;
      toastUndo.onclick = () => {
        hideToast();
        onUndo();
      };
    } else {
      toastUndo.hidden = true;
      toastUndo.onclick = null;
    }
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  if (toastUndo) {
    toastUndo.hidden = true;
    toastUndo.onclick = null;
  }
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function renderFormattedText(node, text) {
  node.replaceChildren();
  const parts = String(text ?? '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.append(strong);
    } else if (part) {
      node.append(document.createTextNode(part));
    }
  }
}

function todayLocalISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatEUR(amount, lang) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-IE';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} €`;
  }
}

function formatNum(n, lang, decimals = 2) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(n);
  } catch {
    return n.toFixed(decimals);
  }
}

function formatDisplayDate(iso, lang) {
  const dt = parseISODateUTC(iso);
  if (!dt) return '—';
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(dt);
  } catch {
    return iso;
  }
}

function tFmt(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

// Language setup
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_KEY_LANG)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

// Revision-safe v1 -> v2 state persistence preserving existing slug key (R245 & rollback safe)
const defaultState = () => ({
  schemaVersion: 2,
  years: 5,
  months: 0,
  salary: '2500',
  negotiated: '',
  signatureDate: todayLocalISO(),
  avg12: '',
  avg3: '',
  bonus: ''
});

function validateStateObj(obj, expectedVersion) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  if (obj.schemaVersion !== expectedVersion) return false;
  if (!Number.isInteger(obj.years) || obj.years < 0 || obj.years > 50) return false;
  if (!Number.isInteger(obj.months) || obj.months < 0 || obj.months > 11) return false;
  if (typeof obj.salary !== 'string' || typeof obj.negotiated !== 'string') return false;
  if (typeof obj.avg12 !== 'string' || typeof obj.avg3 !== 'string' || typeof obj.bonus !== 'string') return false;
  if (!parseISODateUTC(obj.signatureDate)) return false;
  return true;
}

function transformV1ToV2(v1) {
  const base = defaultState();
  if (!v1 || typeof v1 !== 'object' || v1.schemaVersion !== 1) return null;
  if (Number.isInteger(v1.years) && v1.years >= 0 && v1.years <= 50) base.years = v1.years;
  if (Number.isInteger(v1.months) && v1.months >= 0 && v1.months <= 11) base.months = v1.months;
  if (typeof v1.salary === 'string' || typeof v1.salary === 'number') base.salary = String(v1.salary);
  if (typeof v1.negotiated === 'string' || typeof v1.negotiated === 'number') base.negotiated = String(v1.negotiated);
  if (parseISODateUTC(v1.signatureDate)) base.signatureDate = v1.signatureDate;
  if (typeof v1.avg12 === 'string') base.avg12 = v1.avg12;
  if (typeof v1.avg3 === 'string') base.avg3 = v1.avg3;
  if (typeof v1.bonus === 'string') base.bonus = v1.bonus;
  return base;
}

function projectV2ToV1(v2) {
  if (!validateStateObj(v2, 2)) return { lossless: false, v1State: null };
  return {
    lossless: true,
    v1State: {
      schemaVersion: 1,
      years: v2.years,
      months: v2.months,
      salary: v2.salary,
      negotiated: v2.negotiated,
      signatureDate: v2.signatureDate,
      avg12: v2.avg12,
      avg3: v2.avg3,
      bonus: v2.bonus
    }
  };
}

const storage = ck.createRevisionSafeStorage({
  appId: 'fr-rupture-conv',
  legacyKey: STORAGE_KEY_STATE,
  v2Key: STORAGE_KEY_STATE_V2,
  targetSchemaVersion: 2,
  defaultState: defaultState(),
  validateV2: obj => validateStateObj(obj, 2),
  transformV1ToV2,
  projectV2ToV1
});

function applyHashParamsToState(target) {
  if (!location.hash || location.hash.length <= 1) return false;
  let changed = false;
  try {
    const params = new URLSearchParams(location.hash.slice(1));
    const y = Number(params.get('y'));
    const m = Number(params.get('m'));
    if (params.has('y') && Number.isInteger(y) && y >= 0 && y <= 50) { target.years = y; changed = true; }
    if (params.has('m') && Number.isInteger(m) && m >= 0 && m <= 11) { target.months = m; changed = true; }
    if (params.has('sal')) {
      const s = Number(params.get('sal'));
      if (Number.isFinite(s) && s >= 0) { target.salary = String(s); changed = true; }
    }
    if (params.has('neg')) {
      const n = Number(params.get('neg'));
      if (Number.isFinite(n) && n > 0) { target.negotiated = String(n); changed = true; }
    }
    if (params.has('sig') && parseISODateUTC(params.get('sig'))) {
      target.signatureDate = params.get('sig');
      changed = true;
    }
  } catch {}
  return changed;
}

function loadState() {
  const loaded = storage.load();
  const base = loaded?.state && validateStateObj(loaded.state, 2) ? loaded.state : defaultState();
  if (loaded?.needsRecovery) storageConflictBanner = true;
  applyHashParamsToState(base);
  return base;
}

let state = loadState();

function saveState() {
  const res = storage.save(state);
  if (res && res.conflict) {
    storageConflictBanner = true;
  } else if (res && res.saved) {
    storageConflictBanner = false;
  }
}

function syncInputsFromState() {
  el('yearsInput').value = String(state.years);
  el('monthsInput').value = String(state.months);
  el('salaryInput').value = state.salary;
  el('negotiatedInput').value = state.negotiated;
  el('signatureDate').value = state.signatureDate;
  el('avg12Input').value = state.avg12;
  el('avg3Input').value = state.avg3;
  el('bonusInput').value = state.bonus;
}

function normalizeDecimalEntry(raw) {
  const s = String(raw ?? '').trim();
  // Convert single French decimal comma without dot into dot for strict parser
  if (/^\d+(?:,\d{1,2})$/.test(s)) return s.replace(',', '.');
  return s;
}

function evaluateCurrentInputs() {
  return ckEngine.evaluate({
    years: el('yearsInput').value,
    months: el('monthsInput').value,
    refSalary: normalizeDecimalEntry(el('salaryInput').value),
    negotiatedGross: normalizeDecimalEntry(el('negotiatedInput').value),
    avg12: normalizeDecimalEntry(el('avg12Input').value),
    avg3: normalizeDecimalEntry(el('avg3Input').value),
    annualBonus: normalizeDecimalEntry(el('bonusInput').value)
  }, { evaluationDate: LAW_META.effectiveFrom });
}

function readStateFromInputs() {
  const yRaw = el('yearsInput').value;
  const mRaw = el('monthsInput').value;
  const yNum = Number(yRaw);
  const mNum = Number(mRaw);
  if (yRaw !== '' && Number.isInteger(yNum) && yNum >= 0 && yNum <= 50) state.years = yNum;
  if (mRaw !== '' && Number.isInteger(mNum) && mNum >= 0 && mNum <= 11) state.months = mNum;
  const salRes = ckEngine.evaluate({
    years: '0',
    months: '0',
    refSalary: normalizeDecimalEntry(el('salaryInput').value),
    negotiatedGross: normalizeDecimalEntry(el('negotiatedInput').value)
  }, { evaluationDate: LAW_META.effectiveFrom });
  if (salRes.outputs.statutoryMinMinor?.status === 'ok') {
    state.salary = el('salaryInput').value;
  }
  if (salRes.outputs.hasNegotiated?.status === 'ok') {
    state.negotiated = el('negotiatedInput').value;
  }
  state.signatureDate = parseISODateUTC(el('signatureDate').value) ? el('signatureDate').value : todayLocalISO();
  state.avg12 = el('avg12Input').value;
  state.avg3 = el('avg3Input').value;
  state.bonus = el('bonusInput').value;
}

function clearInlineError(id) {
  const node = el(id + 'DraftError');
  if (node) node.remove();
  const inp = el(id);
  if (inp) {
    inp.removeAttribute('aria-invalid');
    inp.removeAttribute('aria-errormessage');
  }
}

function setInlineError(id, message) {
  const inp = el(id);
  if (!inp) return;
  const errId = id + 'DraftError';
  inp.setAttribute('aria-invalid', 'true');
  inp.setAttribute('aria-errormessage', errId);
  let node = el(errId);
  if (!node) {
    node = document.createElement('small');
    node.id = errId;
    node.className = 'inline-warn';
    node.setAttribute('role', 'alert');
    const anchor = inp.parentElement?.classList?.contains('stepper') ? inp.parentElement : inp;
    anchor.insertAdjacentElement('afterend', node);
  }
  node.textContent = '⚠ ' + message;
}

function updateOutputs() {
  const lang = currentLang();
  const t = messages[lang];

  const evalRes = evaluateCurrentInputs();
  const tl = computeTimeline(state.signatureDate);

  // Manage inline validation error state for core fields
  for (const id of ['yearsInput', 'monthsInput', 'salaryInput', 'negotiatedInput']) {
    clearInlineError(id);
  }

  const shareBtn = el('share');
  const heroCard = document.querySelector('.hero-card');
  const csgNote = el('csgNote');
  const alertsBox = el('alertsBox');
  const alerts = [];

  if (storageConflictBanner) {
    alerts.push({ kind: 'warn', text: t.storageConflictWarning });
  }

  // R130 / R196 LAW_META reviewDue check (remains open for indicative estimates)
  const reviewNotice = ck.checkLawReviewDue(LAW_META, new Date());
  if (reviewNotice.due) {
    alerts.push({
      kind: 'warn',
      text: tFmt(t.reviewDueWarning, { date: LAW_META.reviewDue, year: LAW_META.taxYear })
    });
  } else if (state.signatureDate && state.signatureDate >= '2027-01-01') {
    alerts.push({ kind: 'info', text: t.year2027Notice });
  }

  if (!evalRes.actionsAllowed || !evalRes.snapshot) {
    const fieldMap = {
      years: { id: 'yearsInput', msg: t.invalidYearsError },
      months: { id: 'monthsInput', msg: t.invalidMonthsError },
      refSalary: { id: 'salaryInput', msg: t.invalidAmountError },
      negotiatedGross: { id: 'negotiatedInput', msg: t.invalidAmountError }
    };
    const errInfo = fieldMap[evalRes.errorField];
    if (errInfo) setInlineError(errInfo.id, errInfo.msg);
    else if (evalRes.errorField === 'avg12' || evalRes.errorField === 'avg3' || evalRes.errorField === 'annualBonus') {
      alerts.push({ kind: 'warn', text: t.invalidAmountError });
    }

    if (heroCard) heroCard.classList.add('has-invalid');
    ck.retractDerivedOutputs(['statutoryOut', 'formulaDetail', 'netOut', 'employerOut', 'employerNote']);
    csgNote.hidden = true;
    csgNote.textContent = '';
    if (shareBtn) shareBtn.disabled = true;
  } else {
    if (heroCard) heroCard.classList.remove('has-invalid');
    if (shareBtn) shareBtn.disabled = false;

    const o = evalRes.snapshot.outputs;
    const refSalaryEur = Number(ck.parseStrictInputNumber(normalizeDecimalEntry(el('salaryInput').value || '0'), {
      digits: 2, decimal: '.', group: ',', allowGrouping: true, allowSpaceGrouping: true, signed: false
    }).value || 0n) / 100;

    const sev = {
      years: ck.toSafeIntegerOrThrow(o.totalMonths) / 12 | 0,
      months: ck.toSafeIntegerOrThrow(o.totalMonths) % 12,
      totalMonths: ck.toSafeIntegerOrThrow(o.totalMonths),
      totalFactor: ck.toSafeIntegerOrThrow(o.totalFactorHundredths) / 100,
      refSalary: refSalaryEur,
      statutoryMin: ck.toSafeIntegerOrThrow(o.statutoryMinMinor) / 100,
      belowMinimum: o.belowMinimum,
      csgCrdsAmount: ck.toSafeIntegerOrThrow(o.csgCrdsMinor) / 100,
      estimatedNetBeforeIR: ck.toSafeIntegerOrThrow(o.estimatedNetBeforeIrMinor) / 100,
      employerContrib40: ck.toSafeIntegerOrThrow(o.employerContrib40Minor) / 100,
      estimatedEmployerTotal: ck.toSafeIntegerOrThrow(o.estimatedEmployerTotalMinor) / 100,
      taxableIR: ck.toSafeIntegerOrThrow(o.taxableIrMinor) / 100,
      exceeds2Pass: o.exceeds2Pass,
      exceeds10Pass: o.exceeds10Pass
    };

    el('statutoryOut').textContent = formatEUR(sev.statutoryMin, lang);
    el('formulaDetail').textContent = tFmt(t.factorDetail, {
      y: sev.years,
      m: sev.months,
      factor: formatNum(sev.totalFactor, lang, 2),
      sal: formatEUR(sev.refSalary, lang)
    });

    el('netOut').textContent = formatEUR(sev.estimatedNetBeforeIR, lang);
    if (sev.csgCrdsAmount > 0) {
      csgNote.hidden = false;
      csgNote.textContent = `${t.csgLabel}: −${formatEUR(sev.csgCrdsAmount, lang)}`;
    } else {
      csgNote.hidden = true;
      csgNote.textContent = '';
    }

    el('employerOut').textContent = formatEUR(sev.estimatedEmployerTotal, lang);
    el('employerNote').textContent = tFmt(t.employerContribNote, {
      amount: formatEUR(sev.employerContrib40, lang)
    });

    if (sev.belowMinimum) {
      alerts.push({
        kind: 'warn',
        text: tFmt(t.belowMinWarning, { min: formatEUR(sev.statutoryMin, lang) })
      });
    }
    if (sev.totalMonths > 0 && sev.totalMonths < 8) {
      alerts.push({ kind: 'info', text: t.shortSeniorityNote });
    }
    if (sev.exceeds10Pass) {
      alerts.push({
        kind: 'warn',
        text: tFmt(t.pass10Warning, { limit: formatEUR(CONSTANTS_2026.SS_TOTAL_LOSS_THRESHOLD, lang) })
      });
    } else if (sev.exceeds2Pass) {
      alerts.push({
        kind: 'warn',
        text: tFmt(t.pass2Warning, { limit: formatEUR(CONSTANTS_2026.SS_EXEMPT_LIMIT, lang) })
      });
    }
    if (sev.taxableIR > 0) {
      alerts.push({
        kind: 'warn',
        text: tFmt(t.taxableIRNote, { amount: formatEUR(sev.taxableIR, lang) })
      });
    }

    // Reference helper button preview
    const refBestEur = ck.toSafeIntegerOrThrow(o.refBestMinor) / 100;
    el('applyRef').textContent = tFmt(t.applyRef, { amount: formatEUR(refBestEur, lang) });
  }

  if (tl) {
    el('earliestEndOut').textContent = formatDisplayDate(tl.earliestContractEnd, lang);
    el('durationNote').textContent = tFmt(t.earliestEndDuration, { days: tl.totalCalendarDays });
  } else {
    el('earliestEndOut').textContent = '—';
    el('durationNote').textContent = '';
  }

  alertsBox.replaceChildren();
  alertsBox.hidden = alerts.length === 0;
  for (const a of alerts) {
    const div = document.createElement('div');
    div.className = 'alert-item' + (a.kind === 'info' ? ' alert-info' : '');
    div.textContent = a.text;
    alertsBox.append(div);
  }

  // Timeline rendering
  const list = el('timelineList');
  list.replaceChildren();
  if (tl) {
    const steps = [
      { num: '1', title: t.step1Title, date: tl.signatureDate, sub: t.step1Sub, ext: '' },
      {
        num: '2',
        title: t.step2Title,
        date: tl.retractEnd,
        sub: t.step2Sub,
        ext: tl.retractExtendedDays > 0 ? tFmt(t.step2Extended, { days: tl.retractExtendedDays }) : ''
      },
      { num: '3', title: t.step3Title, date: tl.earliestSend, sub: t.step3Sub, ext: '' },
      {
        num: '4',
        title: t.step4Title,
        date: tl.homologationDate,
        sub: t.step4Sub,
        ext: tl.homologationExtendedDays > 0 ? tFmt(t.step4Extended, { days: tl.homologationExtendedDays }) : ''
      },
      { num: '5', title: t.step5Title, date: tl.earliestContractEnd, sub: t.step5Sub, ext: '', isFinal: true }
    ];
    for (const st of steps) {
      const li = document.createElement('li');
      li.className = 'timeline-step' + (st.isFinal ? ' is-final' : '');
      const num = document.createElement('span');
      num.className = 'step-num';
      num.textContent = st.num;

      const body = document.createElement('div');
      body.className = 'step-body';

      const top = document.createElement('div');
      top.className = 'step-top';
      const title = document.createElement('span');
      title.className = 'step-title';
      title.textContent = st.title;
      const dateEl = document.createElement('span');
      dateEl.className = 'step-date';
      dateEl.dir = 'ltr';
      dateEl.textContent = formatDisplayDate(st.date, lang);
      top.append(title, dateEl);

      const sub = document.createElement('span');
      sub.className = 'step-sub';
      sub.textContent = st.sub;
      body.append(top, sub);

      if (st.ext) {
        const ext = document.createElement('span');
        ext.className = 'step-ext';
        ext.textContent = st.ext;
        body.append(ext);
      }
      li.append(num, body);
      list.append(li);
    }
  }
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle + ' (FR)';
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (node.dataset.rich) renderFormattedText(node, t[key]);
    else node.textContent = t[key];
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'fr-rupture-conv', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  updateOutputs();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_KEY_LANG, choice);
    else localStorage.removeItem(STORAGE_KEY_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});
window.addEventListener('hashchange', () => {
  if (applyHashParamsToState(state)) {
    syncInputsFromState();
    saveState();
    updateOutputs();
  }
});
el('help').onclick = () => dialog.showModal();

// Stepper & input bindings
function stepValue(id, delta, min, max) {
  const cur = Math.floor(Number(el(id).value)) || 0;
  const next = Math.min(max, Math.max(min, cur + delta));
  el(id).value = String(next);
  readStateFromInputs();
  saveState();
  updateOutputs();
}

el('yearsDec').onclick = () => stepValue('yearsInput', -1, 0, 50);
el('yearsInc').onclick = () => stepValue('yearsInput', 1, 0, 50);
el('monthsDec').onclick = () => stepValue('monthsInput', -1, 0, 11);
el('monthsInc').onclick = () => stepValue('monthsInput', 1, 0, 11);

for (const id of ['yearsInput', 'monthsInput', 'salaryInput', 'negotiatedInput', 'signatureDate', 'avg12Input', 'avg3Input', 'bonusInput']) {
  el(id).addEventListener('input', () => {
    readStateFromInputs();
    saveState();
    updateOutputs();
  });
}

el('applyDates').onclick = () => {
  const res = computeSeniorityFromDates(el('startDate').value, el('endDate').value);
  const errEl = el('datesError');
  if (!res) {
    errEl.hidden = false;
    return;
  }
  errEl.hidden = true;
  state.years = res.years;
  state.months = res.months;
  syncInputsFromState();
  saveState();
  updateOutputs();
};

el('applyRef').onclick = () => {
  const ref = computeReferenceSalary(el('avg12Input').value, el('avg3Input').value, el('bonusInput').value);
  state.salary = String(ref.best);
  el('salaryInput').value = state.salary;
  readStateFromInputs();
  saveState();
  updateOutputs();
};

el('sample').onclick = () => {
  state = {
    schemaVersion: 2,
    years: 12,
    months: 6,
    salary: '3200',
    negotiated: '15000',
    signatureDate: state.signatureDate || todayLocalISO(),
    avg12: '3100',
    avg3: '3000',
    bonus: '2400'
  };
  syncInputsFromState();
  saveState();
  updateOutputs();
  showToast(messages[currentLang()].exampleToast, 2000);
};

el('reset').onclick = () => {
  const lang = currentLang();
  undoSnapshot = { ...state };
  state = {
    schemaVersion: 2,
    years: 0,
    months: 0,
    salary: '',
    negotiated: '',
    signatureDate: todayLocalISO(),
    avg12: '',
    avg3: '',
    bonus: ''
  };
  syncInputsFromState();
  saveState();
  updateOutputs();
  showToast(messages[lang].resetToast, 4000, () => {
    if (!undoSnapshot) return;
    state = undoSnapshot;
    undoSnapshot = null;
    syncInputsFromState();
    saveState();
    updateOutputs();
    showToast(messages[currentLang()].restoredToast, 1800);
  });
};

el('share').onclick = async () => {
  const lang = currentLang();
  const t = messages[lang];
  const evalRes = evaluateCurrentInputs();
  if (!evalRes.actionsAllowed || !evalRes.snapshot) return;

  const sev = computeSeverance({
    years: state.years,
    months: state.months,
    refSalary: state.salary,
    negotiatedGross: state.negotiated
  });
  const tl = computeTimeline(state.signatureDate);

  const hashParams = new URLSearchParams({
    y: String(sev.years),
    m: String(sev.months),
    sal: String(sev.refSalary),
    sig: state.signatureDate
  });
  if (sev.hasNegotiated) hashParams.set('neg', String(sev.negotiatedInput));
  const shareUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/fr-rupture-conv/#' + hashParams.toString()
    : location.origin + location.pathname + '#' + hashParams.toString();

  const lines = [
    t.summaryHeader,
    tFmt(t.summarySeniority, { y: sev.years, m: sev.months, sal: formatEUR(sev.refSalary, lang) }),
    tFmt(t.summaryStatutory, { min: formatEUR(sev.statutoryMin, lang) }),
    tFmt(t.summaryNegotiated, {
      gross: formatEUR(sev.effectiveGross, lang),
      net: formatEUR(sev.estimatedNetBeforeIR, lang)
    }),
    tFmt(t.summaryEmployer, {
      contrib: formatEUR(sev.employerContrib40, lang),
      total: formatEUR(sev.estimatedEmployerTotal, lang)
    })
  ];
  if (tl) {
    lines.push(tFmt(t.summaryTimeline, {
      sig: tl.signatureDate,
      ret: tl.retractEnd,
      send: tl.earliestSend,
      hom: tl.homologationDate,
      end: tl.earliestContractEnd
    }));
  }
  lines.push(shareUrl);
  const summaryText = lines.join('\n');

  if (navigator.share) {
    try {
      await navigator.share({ title: t.appTitle, text: summaryText });
      showToast(t.sharedToast, 1800);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard?.writeText || typeof document.execCommand === 'function') {
    try {
      await copyWithSelection(summaryText);
      showToast(t.copiedToast, 1800);
      return;
    } catch {}
  }
  showToast(t.copiedToast, 1800);
};

// Keyboard shortcut: '?' opens Help when not typing in an input
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === '?' && dialog && !dialog.open) {
    event.preventDefault();
    dialog.showModal();
  }
});

// Initialize default date fields in helper & render
el('startDate').value = '2021-01-04';
el('endDate').value = state.signatureDate;
syncInputsFromState();
translate();

async function copyWithSelection(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch { /* Try the selected text below. */ }
  const field = document.createElement('textarea');
  const focus = document.activeElement;
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  try {
    (document.querySelector('dialog:modal') || document.body).append(field);
    field.focus({ preventScroll: true });
    field.select();
    if (!document.execCommand('copy')) throw new Error('Copy unavailable');
  } finally {
    field.remove();
    focus?.focus({ preventScroll: true });
  }
}

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();

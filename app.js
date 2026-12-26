'use strict';

const el = id => document.getElementById(id);
const STORAGE_KEY_LANG = 'fr-rupture-conv.language';
const STORAGE_KEY_STATE = 'fr-rupture-conv.state.v1';

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastMsg = el('toastMsg');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let undoSnapshot = null;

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

// State setup with schemaVersion & URL hash prefill
const defaultState = () => ({
  schemaVersion: 1,
  years: 5,
  months: 0,
  salary: '2500',
  negotiated: '',
  signatureDate: todayLocalISO(),
  avg12: '',
  avg3: '',
  bonus: ''
});

function loadState() {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.schemaVersion === 1) {
        if (Number.isInteger(parsed.years) && parsed.years >= 0 && parsed.years <= 50) base.years = parsed.years;
        if (Number.isInteger(parsed.months) && parsed.months >= 0 && parsed.months <= 11) base.months = parsed.months;
        if (typeof parsed.salary === 'string' || typeof parsed.salary === 'number') base.salary = String(parsed.salary);
        if (typeof parsed.negotiated === 'string' || typeof parsed.negotiated === 'number') base.negotiated = String(parsed.negotiated);
        if (parseISODateUTC(parsed.signatureDate)) base.signatureDate = parsed.signatureDate;
        if (typeof parsed.avg12 === 'string') base.avg12 = parsed.avg12;
        if (typeof parsed.avg3 === 'string') base.avg3 = parsed.avg3;
        if (typeof parsed.bonus === 'string') base.bonus = parsed.bonus;
      }
    }
  } catch { /* self-heal on corrupt JSON */ }

  // Apply safe # hash params if present (numbers & ISO date only)
  if (location.hash && location.hash.length > 1) {
    try {
      const params = new URLSearchParams(location.hash.slice(1));
      const y = Number(params.get('y'));
      const m = Number(params.get('m'));
      if (params.has('y') && Number.isFinite(y)) base.years = Math.min(50, Math.max(0, Math.floor(y)));
      if (params.has('m') && Number.isFinite(m)) base.months = Math.min(11, Math.max(0, Math.floor(m)));
      if (params.has('sal')) {
        const s = Number(params.get('sal'));
        if (Number.isFinite(s) && s >= 0) base.salary = String(s);
      }
      if (params.has('neg')) {
        const n = Number(params.get('neg'));
        if (Number.isFinite(n) && n > 0) base.negotiated = String(n);
      }
      if (params.has('sig') && parseISODateUTC(params.get('sig'))) {
        base.signatureDate = params.get('sig');
      }
    } catch {}
  }
  return base;
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
  } catch {}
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

function readStateFromInputs() {
  const y = Math.floor(Number(el('yearsInput').value));
  const m = Math.floor(Number(el('monthsInput').value));
  state.years = Number.isFinite(y) ? Math.min(50, Math.max(0, y)) : 0;
  state.months = Number.isFinite(m) ? Math.min(11, Math.max(0, m)) : 0;
  state.salary = el('salaryInput').value;
  state.negotiated = el('negotiatedInput').value;
  state.signatureDate = parseISODateUTC(el('signatureDate').value) ? el('signatureDate').value : todayLocalISO();
  state.avg12 = el('avg12Input').value;
  state.avg3 = el('avg3Input').value;
  state.bonus = el('bonusInput').value;
}

function updateOutputs() {
  const lang = currentLang();
  const t = messages[lang];

  const sev = computeSeverance({
    years: state.years,
    months: state.months,
    refSalary: state.salary,
    negotiatedGross: state.negotiated
  });
  const tl = computeTimeline(state.signatureDate);

  el('statutoryOut').textContent = formatEUR(sev.statutoryMin, lang);
  el('formulaDetail').textContent = tFmt(t.factorDetail, {
    y: sev.years,
    m: sev.months,
    factor: formatNum(sev.totalFactor, lang, 2),
    sal: formatEUR(sev.refSalary, lang)
  });

  el('netOut').textContent = formatEUR(sev.estimatedNetBeforeIR, lang);
  const csgNote = el('csgNote');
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

  if (tl) {
    el('earliestEndOut').textContent = formatDisplayDate(tl.earliestContractEnd, lang);
    el('durationNote').textContent = tFmt(t.earliestEndDuration, { days: tl.totalCalendarDays });
  } else {
    el('earliestEndOut').textContent = '—';
    el('durationNote').textContent = '';
  }

  // Alerts
  const alerts = [];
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

  const alertsBox = el('alertsBox');
  alertsBox.replaceChildren();
  alertsBox.hidden = alerts.length === 0;
  for (const a of alerts) {
    const div = document.createElement('div');
    div.className = 'alert-item' + (a.kind === 'info' ? ' alert-info' : '');
    div.textContent = a.text;
    alertsBox.append(div);
  }

  // Reference helper button preview
  const ref = computeReferenceSalary(state.avg12, state.avg3, state.bonus);
  el('applyRef').textContent = tFmt(t.applyRef, { amount: formatEUR(ref.best, lang) });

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
    schemaVersion: 1,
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
    schemaVersion: 1,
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
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(summaryText);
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

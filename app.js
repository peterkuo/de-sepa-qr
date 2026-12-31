'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'de-sepa-qr.language';
const DRAFT_KEY = 'de-sepa-qr.draft';
const SAVED_KEY = 'de-sepa-qr.recipients';
const MAX_SAVED = 8;

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

const FIELD_IDS = ['recipient', 'iban', 'bic', 'amount', 'remittance', 'purpose', 'rfRef', 'info'];

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

let toastTimer = 0;
let undoSnapshot = null;
let currentMatrix = null;
let currentResult = null;
let currentSvgMarkup = '';

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars = {}) {
  const dict = messages[currentLang()] || messages.en;
  let text = dict[key] ?? messages.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.onUndo && toastUndo) {
    toastUndo.hidden = false;
    toastUndo.textContent = t('undoBtn');
    toastUndo.onclick = () => {
      clearTimeout(toastTimer);
      hideToast();
      options.onUndo();
    };
    toast.classList.add('has-action');
  } else if (toastUndo) {
    toastUndo.hidden = true;
    toastUndo.onclick = null;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  const duration = options.durationMs ?? (options.onUndo ? 5000 : 1800);
  toastTimer = setTimeout(hideToast, duration);
}

function hideToast() {
  if (!toast) return;
  toast.classList.remove('show', 'has-action');
  if (toastUndo) {
    toastUndo.hidden = true;
    toastUndo.onclick = null;
  }
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function renderBoldText(node, text) {
  node.replaceChildren();
  const parts = String(text ?? '').split(/\*\*([^*]+)\*\*/g);
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    if (i % 2 === 1) {
      const strong = document.createElement('strong');
      strong.textContent = parts[i];
      node.append(strong);
    } else {
      node.append(document.createTextNode(parts[i]));
    }
  }
}

function readFields() {
  const out = {};
  for (const id of FIELD_IDS) out[id] = el(id)?.value ?? '';
  return out;
}

function writeFields(data) {
  for (const id of FIELD_IDS) {
    const input = el(id);
    if (input) input.value = typeof data?.[id] === 'string' ? data[id] : '';
  }
}

function saveDraft() {
  try {
    const payload = { schemaVersion: 1, fields: readFields() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
  } catch {}
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.fields || typeof parsed.fields !== 'object') return null;
    return parsed.fields;
  } catch {
    return null;
  }
}

function loadSavedRecipients() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
    return list.filter(item =>
      item && typeof item.recipient === 'string' && typeof item.iban === 'string'
    ).slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

function storeSavedRecipients(items) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ schemaVersion: 1, items: items.slice(0, MAX_SAVED) }));
    return true;
  } catch {
    return false;
  }
}

function renderSavedRecipients() {
  const bar = el('savedBar');
  const listEl = el('savedList');
  if (!bar || !listEl) return;
  const items = loadSavedRecipients();
  listEl.replaceChildren();
  bar.hidden = items.length === 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const chip = document.createElement('div');
    chip.className = 'saved-chip';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'chip-load';
    loadBtn.textContent = item.recipient;
    loadBtn.title = `${item.recipient} · ${formatIban(item.iban)}`;
    loadBtn.addEventListener('click', () => {
      el('recipient').value = item.recipient;
      el('iban').value = formatIban(item.iban);
      el('bic').value = item.bic || '';
      saveDraft();
      updateAll();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'chip-del';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', t('removeSavedAria', { name: item.recipient }));
    delBtn.addEventListener('click', () => {
      const next = loadSavedRecipients().filter((_, idx) => idx !== i);
      storeSavedRecipients(next);
      renderSavedRecipients();
      showToast(t('toastRemovedRecipient'));
    });

    chip.append(loadBtn, delBtn);
    listEl.append(chip);
  }
}

function buildSvgFromMatrix(matrix, ariaLabel) {
  const size = matrix.length;
  let path = '';
  for (let y = 0; y < size; y++) {
    const row = matrix[y];
    let x = 0;
    while (x < size) {
      if (!row[x]) { x++; continue; }
      let run = 1;
      while (x + run < size && row[x + run]) run++;
      path += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  }
  const escapedLabel = String(ariaLabel || 'SEPA GiroCode')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapedLabel}">` +
    `<rect width="${size}" height="${size}" fill="#ffffff"/>` +
    `<path d="${path}" fill="#000000"/>` +
    `</svg>`;
}

function formatError(err) {
  if (!err) return '';
  switch (`${err.field}:${err.code}`) {
    case 'recipient:empty': return t('errRecipientEmpty');
    case 'recipient:length': return t('errRecipientLength');
    case 'iban:empty': return t('errIbanEmpty');
    case 'iban:chars': return t('errIbanChars');
    case 'iban:nonSepa': return t('errIbanNonSepa', { country: err.detail?.country || '??' });
    case 'iban:length': return t('errIbanLength', {
      country: err.detail?.country || '',
      expected: err.detail?.expectedLength ?? '',
      actual: err.detail?.actualLength ?? ''
    });
    case 'iban:checksum': return t('errIbanChecksum');
    case 'bic:format': return t('errBicFormat');
    case 'amount:format': return t('errAmountFormat');
    case 'amount:range': return t('errAmountRange');
    case 'purpose:format': return t('errPurposeFormat');
    case 'rfRef:format': return t('errRfFormat');
    case 'rfRef:checksum': return t('errRfChecksum');
    case 'remittance:exclusiveWithRf': return t('errRemittanceExclusive');
    case 'remittance:length': return t('errRemittanceLength');
    case 'info:length': return t('errInfoLength');
    case 'payload:byteLimit': return t('errByteLimit', { bytes: err.byteLength ?? '' });
    default: return '';
  }
}

function setFieldError(inputId, errId, message, show) {
  const input = el(inputId);
  const errEl = el(errId);
  if (input) input.setAttribute('aria-invalid', show && message ? 'true' : 'false');
  if (errEl) {
    errEl.hidden = !(show && message);
    errEl.textContent = show && message ? message : '';
  }
}

function updateAll() {
  const fields = readFields();
  const recipientTrim = sanitizeLine(fields.recipient);
  const remittanceTrim = sanitizeLine(fields.remittance);
  const infoTrim = sanitizeLine(fields.info);

  el('recipientCount').textContent = t('charsCounter', { count: recipientTrim.length, max: 70 });
  el('remittanceCount').textContent = t('charsCounter', { count: remittanceTrim.length, max: 140 });
  el('infoCount').textContent = t('charsCounter', { count: infoTrim.length, max: 70 });

  const result = buildEpcPayload(fields);
  currentResult = result;
  el('bytesBadge').textContent = t('bytesCounter', { bytes: result.byteLength });
  el('payloadPreview').textContent = result.payload;

  const byField = new Map();
  for (const err of result.errors) {
    if (!byField.has(err.field)) byField.set(err.field, err);
  }

  const hasRecipientInput = fields.recipient.trim().length > 0;
  const hasIbanInput = fields.iban.trim().length > 0;
  const hasBicInput = fields.bic.trim().length > 0;
  const hasAmountInput = fields.amount.trim().length > 0;
  const hasPurposeInput = fields.purpose.trim().length > 0;
  const hasRfInput = fields.rfRef.trim().length > 0;
  const hasRemittanceInput = fields.remittance.trim().length > 0;
  const hasInfoInput = fields.info.trim().length > 0;

  setFieldError('recipient', 'recipientErr', formatError(byField.get('recipient')), hasRecipientInput);
  setFieldError('iban', 'ibanErr', formatError(byField.get('iban')), hasIbanInput);
  setFieldError('bic', 'bicErr', formatError(byField.get('bic')), hasBicInput);
  setFieldError('amount', 'amountErr', formatError(byField.get('amount')), hasAmountInput);
  setFieldError('purpose', 'purposeErr', formatError(byField.get('purpose')), hasPurposeInput);
  setFieldError('rfRef', 'rfErr', formatError(byField.get('rfRef')), hasRfInput);
  setFieldError('remittance', 'remittanceErr', formatError(byField.get('remittance')), hasRemittanceInput);
  setFieldError('info', 'infoErr', formatError(byField.get('info')), hasInfoInput);

  const payloadErr = byField.get('payload');
  const payloadErrEl = el('payloadErr');
  if (payloadErrEl) {
    payloadErrEl.hidden = !payloadErr;
    payloadErrEl.textContent = payloadErr ? formatError(payloadErr) : '';
  }

  const ibanPill = el('ibanStatus');
  if (hasIbanInput && !byField.has('iban')) {
    ibanPill.hidden = false;
    ibanPill.textContent = t('statusValidIban', { country: result.normalized.country });
  } else {
    ibanPill.hidden = true;
  }

  const bicPill = el('bicStatus');
  if (hasBicInput && !byField.has('bic')) {
    bicPill.hidden = false;
    bicPill.textContent = t('statusValidBic');
  } else {
    bicPill.hidden = true;
  }

  const amountPill = el('amountStatus');
  if (hasAmountInput && !byField.has('amount') && result.normalized.amount) {
    amountPill.hidden = false;
    amountPill.textContent = t('statusValidAmount', { amount: result.normalized.amount });
  } else {
    amountPill.hidden = true;
  }

  const rfPill = el('rfStatus');
  if (hasRfInput && !byField.has('rfRef')) {
    rfPill.hidden = false;
    rfPill.textContent = t('statusValidRf');
  } else {
    rfPill.hidden = true;
  }

  const qrEmpty = el('qrEmpty');
  const qrBox = el('qrBox');
  const qrSummary = el('qrSummary');
  const exportButtons = ['downloadSvg', 'downloadPng', 'shareBtn', 'copyEpcBtn'];

  if (result.ok && typeof QrEncode === 'function') {
    try {
      const matrix = QrEncode(result.payload, 'raw', { ecc: 'medium', border: 4 });
      currentMatrix = matrix;
      const svg = buildSvgFromMatrix(matrix, t('qrAlt', { name: result.normalized.recipient }));
      currentSvgMarkup = '<?xml version="1.0" encoding="UTF-8"?>\n' + svg + '\n';
      qrBox.innerHTML = svg;
      qrEmpty.hidden = true;
      qrBox.hidden = false;

      el('summaryRecipient').textContent = result.normalized.recipient;
      el('summaryIban').textContent = result.normalized.ibanFormatted + (result.normalized.bic ? ` · ${result.normalized.bic}` : '');
      const amtEl = el('summaryAmount');
      if (result.normalized.displayNumber) {
        amtEl.hidden = false;
        amtEl.textContent = `EUR ${result.normalized.displayNumber}`;
      } else {
        amtEl.hidden = true;
        amtEl.textContent = '';
      }
      qrSummary.hidden = false;

      for (const id of exportButtons) el(id).disabled = false;
      return;
    } catch {
      // Fall through to empty state if QR encoding fails unexpectedly.
    }
  }

  currentMatrix = null;
  currentSvgMarkup = '';
  qrBox.replaceChildren();
  qrBox.hidden = true;
  qrEmpty.hidden = false;
  qrSummary.hidden = true;
  for (const id of exportButtons) el(id).disabled = true;
}

function safeFileSlug(name) {
  const ascii = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return ascii ? `girocode-${ascii}` : 'girocode';
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function renderPngBlob(matrix) {
  return new Promise((resolve, reject) => {
    const size = matrix.length;
    const scale = Math.max(8, Math.floor(1024 / size));
    const px = size * scale;
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(Error('Canvas unavailable'));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = '#000000';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (matrix[y][x]) ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(Error('PNG export failed'));
    }, 'image/png');
  });
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function buildShareSummary(res) {
  const lines = [
    'SEPA GiroCode (EPC069-12)',
    `${t('recipientLabel')}: ${res.normalized.recipient}`,
    `IBAN: ${res.normalized.ibanFormatted}`
  ];
  if (res.normalized.bic) lines.push(`BIC: ${res.normalized.bic}`);
  if (res.normalized.displayNumber) lines.push(`EUR: ${res.normalized.displayNumber}`);
  if (res.normalized.rfRef) lines.push(`RF: ${res.normalized.rfRef}`);
  else if (res.normalized.remittance) lines.push(`${t('remittanceLabel')}: ${res.normalized.remittance}`);
  return lines.join('\n');
}

function translate() {
  const code = currentLang();
  const dict = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = code === 'de' ? 'SEPA GiroCode (DE)' : 'SEPA GiroCode (DE)';
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    el(id)?.setAttribute('aria-label', dict[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (dict[key] !== undefined) node.textContent = dict[key];
  }
  for (const node of document.querySelectorAll('[data-rich]')) {
    const key = node.dataset.rich;
    if (dict[key] !== undefined) renderBoldText(node, dict[key]);
  }
  const placeholders = {
    recipient: 'recipientPlaceholder',
    iban: 'ibanPlaceholder',
    bic: 'bicPlaceholder',
    amount: 'amountPlaceholder',
    remittance: 'remittancePlaceholder',
    purpose: 'purposePlaceholder',
    rfRef: 'rfRefPlaceholder',
    info: 'infoPlaceholder'
  };
  for (const [id, key] of Object.entries(placeholders)) {
    const input = el(id);
    if (input && dict[key]) input.placeholder = dict[key];
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'de-sepa-qr', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderSavedRecipients();
  updateAll();
}

el('version').textContent = `${RELEASE} · Beta`;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  language.add(new Option(text.name, code));
}

language.addEventListener('change', () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
});

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

el('help').addEventListener('click', () => dialog?.showModal());

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) {
    event.preventDefault();
    if (dialog?.open) dialog.close();
    else dialog?.showModal();
  }
});

for (const id of FIELD_IDS) {
  const input = el(id);
  if (!input) continue;
  input.addEventListener('input', () => {
    saveDraft();
    updateAll();
  });
}

el('iban').addEventListener('blur', () => {
  const input = el('iban');
  const norm = normalizeIban(input.value);
  if (norm) {
    input.value = formatIban(norm);
    saveDraft();
    updateAll();
  }
});

el('bic').addEventListener('blur', () => {
  const input = el('bic');
  const norm = normalizeBic(input.value);
  if (norm !== input.value) {
    input.value = norm;
    saveDraft();
    updateAll();
  }
});

el('sampleBtn').addEventListener('click', () => {
  writeFields({
    recipient: 'Musterverein e.V.',
    iban: 'DE89 3704 0044 0532 0130 00',
    bic: 'COBADEFFXXX',
    amount: currentLang() === 'de' ? '25,00' : '25.00',
    remittance: 'Mitgliedsbeitrag 2026',
    purpose: '',
    rfRef: '',
    info: ''
  });
  saveDraft();
  updateAll();
  showToast(t('toastSampleLoaded'));
});

el('saveRecipientBtn').addEventListener('click', () => {
  const recipient = sanitizeLine(el('recipient').value);
  const ibanCheck = validateIban(el('iban').value);
  const bicCheck = validateBic(el('bic').value);
  if (!recipient || !ibanCheck.ok || !bicCheck.ok) {
    showToast(t('toastNeedValid'));
    return;
  }
  const existing = loadSavedRecipients().filter(item => item.iban !== ibanCheck.iban);
  existing.unshift({ recipient, iban: ibanCheck.iban, bic: bicCheck.bic });
  if (!storeSavedRecipients(existing)) {
    showToast(t('toastStorageFull'));
    return;
  }
  renderSavedRecipients();
  showToast(t('toastSavedRecipient'));
});

el('clearBtn').addEventListener('click', () => {
  const prev = readFields();
  const hadData = Object.values(prev).some(v => v.trim().length > 0);
  undoSnapshot = hadData ? prev : null;
  writeFields({});
  saveDraft();
  updateAll();
  if (hadData) {
    showToast(t('toastCleared'), {
      durationMs: 5000,
      onUndo: () => {
        if (!undoSnapshot) return;
        writeFields(undoSnapshot);
        undoSnapshot = null;
        saveDraft();
        updateAll();
        showToast(t('toastRestored'));
      }
    });
  } else {
    showToast(t('toastCleared'));
  }
});

el('downloadSvg').addEventListener('click', () => {
  if (!currentResult?.ok || !currentSvgMarkup) return;
  const blob = new Blob([currentSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${safeFileSlug(currentResult.normalized.recipient)}.svg`);
  showToast(t('toastSvgSaved'));
});

el('downloadPng').addEventListener('click', async () => {
  if (!currentResult?.ok || !currentMatrix) return;
  try {
    const blob = await renderPngBlob(currentMatrix);
    triggerDownload(blob, `${safeFileSlug(currentResult.normalized.recipient)}.png`);
    showToast(t('toastPngSaved'));
  } catch {
    showToast(t('toastNeedValid'));
  }
});

el('copyEpcBtn').addEventListener('click', async () => {
  if (!currentResult?.ok) return;
  const ok = await copyText(currentResult.payload);
  showToast(ok ? t('toastCopiedEpc') : t('toastNeedValid'));
});

el('shareBtn').addEventListener('click', async () => {
  if (!currentResult?.ok || !currentMatrix) return;
  const summary = buildShareSummary(currentResult);
  if (typeof navigator.share === 'function') {
    try {
      const pngBlob = await renderPngBlob(currentMatrix);
      const fileName = `${safeFileSlug(currentResult.normalized.recipient)}.png`;
      const file = new File([pngBlob], fileName, { type: 'image/png' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'SEPA GiroCode', text: summary });
      } else {
        await navigator.share({ title: 'SEPA GiroCode', text: summary });
      }
      showToast(t('toastShared'));
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const ok = await copyText(summary);
  showToast(ok ? t('toastShareCopied') : t('toastNeedValid'));
});

window.addEventListener('error', () => {
  showToast(t('toastStorageFull'));
});

window.addEventListener('unhandledrejection', () => {
  showToast(t('toastStorageFull'));
});

const savedDraft = loadDraft();
if (savedDraft) writeFields(savedDraft);
translate();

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

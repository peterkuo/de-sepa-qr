'use strict';

// EPC069-12 (v2.1 / Version 002) SEPA Credit Transfer QR (GiroCode) validation & payload builder.
const SEPA_IBAN_LENGTHS = Object.freeze({
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22,
  DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27,
  HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20,
  LV: 21, MC: 27, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24,
  SE: 24, SI: 19, SK: 24, SM: 27, VA: 22
});

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function utf8ByteLength(str) {
  const s = String(str ?? '');
  if (textEncoder) return textEncoder.encode(s).length;
  let bytes = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; }
    else bytes += 3;
  }
  return bytes;
}

function sanitizeLine(str) {
  return String(str ?? '').replace(/[\r\n\t]+/g, ' ').trim();
}

function mod97(input) {
  let remainder = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    if (ch >= 48 && ch <= 57) {
      remainder = (remainder * 10 + (ch - 48)) % 97;
    } else if (ch >= 65 && ch <= 90) {
      const val = ch - 55;
      remainder = (remainder * 100 + val) % 97;
    } else {
      return -1;
    }
  }
  return remainder;
}

function normalizeIban(raw) {
  return String(raw ?? '').replace(/\s+/g, '').toUpperCase();
}

function formatIban(raw) {
  const clean = normalizeIban(raw);
  return clean.replace(/(.{4})(?=.)/g, '$1 ');
}

function validateIban(raw) {
  const iban = normalizeIban(raw);
  if (!iban) return { ok: false, iban: '', country: '', errorCode: 'empty' };
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) {
    return { ok: false, iban, country: iban.slice(0, 2), errorCode: 'chars' };
  }
  const country = iban.slice(0, 2);
  const expectedLength = SEPA_IBAN_LENGTHS[country];
  if (!expectedLength) {
    return { ok: false, iban, country, errorCode: 'nonSepa' };
  }
  if (iban.length !== expectedLength) {
    return {
      ok: false,
      iban,
      country,
      expectedLength,
      actualLength: iban.length,
      errorCode: 'length'
    };
  }
  if (country === 'DE' && !/^DE\d{20}$/.test(iban)) {
    return { ok: false, iban, country, errorCode: 'chars' };
  }
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  if (mod97(rearranged) !== 1) {
    return { ok: false, iban, country, errorCode: 'checksum' };
  }
  return { ok: true, iban, country, expectedLength, errorCode: null };
}

function normalizeBic(raw) {
  return String(raw ?? '').replace(/\s+/g, '').toUpperCase();
}

function validateBic(raw) {
  const bic = normalizeBic(raw);
  if (!bic) return { ok: true, bic: '', empty: true, errorCode: null };
  if (!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) {
    return { ok: false, bic, empty: false, errorCode: 'format' };
  }
  return { ok: true, bic, empty: false, errorCode: null };
}

function parseEurAmount(raw) {
  const cleaned = String(raw ?? '')
    .replace(/\u20ac|EUR/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return { ok: true, formatted: '', cents: null, errorCode: null };

  let normalized = cleaned;
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replaceAll('.', '').replace(',', '.');
  } else if (/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replaceAll(',', '');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    normalized = cleaned.replace(',', '.');
  } else if (cleaned.includes(',') && cleaned.includes('.')) {
    return { ok: false, formatted: '', cents: null, errorCode: 'format' };
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return { ok: false, formatted: '', cents: null, errorCode: 'format' };
  }
  const [wholeStr, fracStr = ''] = normalized.split('.');
  const cents = BigInt(wholeStr) * 100n + BigInt(fracStr.padEnd(2, '0'));
  if (cents < 1n || cents > 99999999999n) {
    return { ok: false, formatted: '', cents: null, errorCode: 'range' };
  }
  const wholeOut = (cents / 100n).toString();
  const fracOut = (cents % 100n).toString().padStart(2, '0');
  return {
    ok: true,
    formatted: `EUR${wholeOut}.${fracOut}`,
    displayNumber: `${wholeOut}.${fracOut}`,
    cents,
    errorCode: null
  };
}

function validateRfReference(raw) {
  const ref = String(raw ?? '').replace(/\s+/g, '').toUpperCase();
  if (!ref) return { ok: true, ref: '', empty: true, errorCode: null };
  if (!/^RF\d{2}[A-Z0-9]{1,21}$/.test(ref)) {
    return { ok: false, ref, empty: false, errorCode: 'format' };
  }
  if (mod97(ref.slice(4) + ref.slice(0, 4)) !== 1) {
    return { ok: false, ref, empty: false, errorCode: 'checksum' };
  }
  return { ok: true, ref, empty: false, errorCode: null };
}

function validatePurpose(raw) {
  const purpose = String(raw ?? '').replace(/\s+/g, '').toUpperCase();
  if (!purpose) return { ok: true, purpose: '', empty: true, errorCode: null };
  if (!/^[A-Z]{4}$/.test(purpose)) {
    return { ok: false, purpose, empty: false, errorCode: 'format' };
  }
  return { ok: true, purpose, empty: false, errorCode: null };
}

function buildEpcPayload(fields) {
  const recipient = sanitizeLine(fields?.recipient);
  const ibanCheck = validateIban(fields?.iban);
  const bicCheck = validateBic(fields?.bic);
  const amountCheck = parseEurAmount(fields?.amount);
  const purposeCheck = validatePurpose(fields?.purpose);
  const rfCheck = validateRfReference(fields?.rfRef);
  const remittance = sanitizeLine(fields?.remittance);
  const info = sanitizeLine(fields?.info);

  const errors = [];
  if (!recipient) errors.push({ field: 'recipient', code: 'empty' });
  else if (recipient.length > 70) errors.push({ field: 'recipient', code: 'length' });

  if (!ibanCheck.ok) errors.push({ field: 'iban', code: ibanCheck.errorCode, detail: ibanCheck });
  if (!bicCheck.ok) errors.push({ field: 'bic', code: bicCheck.errorCode });
  if (!amountCheck.ok) errors.push({ field: 'amount', code: amountCheck.errorCode });
  if (!purposeCheck.ok) errors.push({ field: 'purpose', code: purposeCheck.errorCode });
  if (!rfCheck.ok) errors.push({ field: 'rfRef', code: rfCheck.errorCode });

  if (!rfCheck.empty && remittance) {
    errors.push({ field: 'remittance', code: 'exclusiveWithRf' });
  }
  if (remittance.length > 140) {
    errors.push({ field: 'remittance', code: 'length' });
  }
  if (info.length > 70) {
    errors.push({ field: 'info', code: 'length' });
  }

  const lines = [
    'BCD',
    '002',
    '1',
    'SCT',
    bicCheck.bic,
    recipient,
    ibanCheck.iban,
    amountCheck.formatted,
    purposeCheck.purpose,
    rfCheck.ref,
    rfCheck.empty ? remittance : '',
    info
  ];

  let lastNonEmpty = 6; // Keep at least lines 1..7 (through IBAN)
  for (let i = lines.length - 1; i >= 7; i--) {
    if (lines[i]) {
      lastNonEmpty = i;
      break;
    }
  }
  const payload = lines.slice(0, lastNonEmpty + 1).join('\n');
  const byteLength = utf8ByteLength(payload);
  if (byteLength > 331) {
    errors.push({ field: 'payload', code: 'byteLimit', byteLength });
  }

  return {
    ok: errors.length === 0,
    errors,
    payload,
    byteLength,
    lines: lines.slice(0, lastNonEmpty + 1),
    normalized: {
      recipient,
      iban: ibanCheck.iban,
      ibanFormatted: formatIban(ibanCheck.iban),
      country: ibanCheck.country,
      bic: bicCheck.bic,
      amount: amountCheck.formatted,
      displayNumber: amountCheck.displayNumber || '',
      purpose: purposeCheck.purpose,
      rfRef: rfCheck.ref,
      remittance: rfCheck.empty ? remittance : '',
      info
    }
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    SEPA_IBAN_LENGTHS,
    utf8ByteLength,
    sanitizeLine,
    normalizeIban,
    formatIban,
    validateIban,
    normalizeBic,
    validateBic,
    parseEurAmount,
    validateRfReference,
    validatePurpose,
    buildEpcPayload
  };
}

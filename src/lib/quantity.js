/**
 * Quantity helpers (fractional quantities: 0.25, 3.5, 3.25 ...).
 * Mirrors back/src/models/shared/quantity.js: at most 3 decimals, and the
 * typed TEXT is the source of truth while editing (so "3." or "" never jumps).
 */
export const QTY_DECIMALS = 3;
const FACTOR = 10 ** QTY_DECIMALS;

export const roundQty = (n) => Math.round((Number(n) || 0) * FACTOR) / FACTOR;
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
/** line total, rounded to the piastre exactly like the server does */
export const lineTotal = (price, qty) => round2((Number(price) || 0) * (Number(qty) || 0));

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** Keep digits and ONE decimal point (accepts Arabic digits and the Arabic/comma separators), max 3 decimals. */
export const sanitizeQtyText = (raw) => {
  let v = String(raw)
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[٫,،]/g, '.')
    .replace(/[^0-9.]/g, '');
  const dot = v.indexOf('.');
  if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '').slice(0, QTY_DECIMALS);
  return v;
};
export const qtyTextToNumber = (text) => {
  if (text === '' || text === '.') return 0;
  const n = parseFloat(text);
  return Number.isNaN(n) ? 0 : roundQty(n);
};
/** Display: whole numbers stay whole, fractions show up to 3 decimals, no trailing zeros. */
export const fmtQty = (n) => {
  const v = roundQty(n);
  return Number.isInteger(v) ? String(v) : String(v);
};

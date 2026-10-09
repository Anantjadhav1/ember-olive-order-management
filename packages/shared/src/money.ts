/**
 * Money is always handled as integer minor units (paise for INR, cents for USD).
 *
 * MySQL stores amounts as DECIMAL(10,2). The mysql2 driver returns DECIMAL columns as
 * strings such as "349.00", which `toMinor` converts without ever passing through
 * floating-point arithmetic. All totals are computed on integers and converted back to
 * DECIMAL strings with `fromMinor` before they are written to the database.
 */

const DECIMAL_PATTERN = /^(-)?(\d{1,13})(?:\.(\d{1,2}))?$/;

/** Converts a decimal string ("349.5", "349.50") or an integer-like number into minor units. */
export function toMinor(value: string | number): number {
  let text: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new RangeError(`Invalid monetary amount: ${value}`);
    text = value.toFixed(2);
  } else {
    text = value.trim();
  }
  const match = DECIMAL_PATTERN.exec(text);
  if (!match) throw new RangeError(`Invalid monetary amount: ${String(value)}`);
  const [, sign, whole = '0', fraction = ''] = match;
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(minor)) throw new RangeError('Monetary amount is out of range');
  return sign && minor !== 0 ? -minor : minor;
}

/** Converts minor units back into a DECIMAL(10,2)-compatible string such as "349.00". */
export function fromMinor(minor: number): string {
  if (!Number.isSafeInteger(minor))
    throw new RangeError(`Minor units must be an integer: ${minor}`);
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * Applies a rate expressed in basis points (1 bp = 0.01%, so 500 = 5%) to an amount and
 * rounds half up to the nearest minor unit.
 */
export function applyBasisPoints(amountMinor: number, basisPoints: number): number {
  if (!Number.isSafeInteger(amountMinor) || !Number.isSafeInteger(basisPoints)) {
    throw new RangeError('Amount and basis points must be integers');
  }
  const raw = (amountMinor * basisPoints) / 10_000;
  return raw >= 0 ? Math.floor(raw + 0.5) : -Math.floor(-raw + 0.5);
}

export interface MoneyFormatOptions {
  currency?: string;
  locale?: string;
}

/** Formats minor units for display. Whole amounts are shown without decimals ("₹349"). */
export function formatMoney(minor: number, options: MoneyFormatOptions = {}): string {
  const { currency = 'INR', locale = 'en-IN' } = options;
  const hasFraction = minor % 100 !== 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

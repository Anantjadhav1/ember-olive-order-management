import crypto from 'node:crypto';

/** Crockford Base32: no I, L, O or U, so numbers are easy to read aloud over the phone. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Human-readable, non-sequential order numbers such as "EO-7K3M9Q". Six random Base32
 * characters give ~1 billion combinations; the database's unique index guarantees
 * uniqueness and the service retries on the (rare) collision. Being non-sequential, they
 * do not reveal order volumes, but they are never used as an authorisation token.
 */
export function generateOrderNumber(
  randomBytes: (size: number) => Uint8Array = crypto.randomBytes,
) {
  const bytes = randomBytes(6);
  let suffix = '';
  for (const byte of bytes) suffix += ALPHABET[byte % 32];
  return `EO-${suffix}`;
}

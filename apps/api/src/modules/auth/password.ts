import argon2 from 'argon2';

/**
 * Argon2id with the OWASP Password Storage Cheat Sheet minimum parameters
 * (m = 19 MiB, t = 2, p = 1). Hashes embed their own parameters and salt, so these can
 * be raised later without invalidating existing passwords.
 */
const HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, HASH_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the same work as a real verification when the email is unknown, so response
 * timing does not reveal which email addresses have accounts.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword('not-a-real-account-password-1');
  await verifyPassword(await dummyHash, password);
  return false;
}

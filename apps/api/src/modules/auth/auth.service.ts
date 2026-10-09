import type { LoginInput, RegisterInput } from '@ember-olive/shared';
import { conflict, HttpError } from '../../lib/http-error.js';
import { usersRepository, type UserRecord } from '../users/users.repository.js';
import { hashPassword, verifyAgainstDummy, verifyPassword } from './password.js';

const invalidCredentials = () =>
  new HttpError(401, 'INVALID_CREDENTIALS', 'That email and password combination is not correct.');

function isDuplicateKey(error: unknown) {
  return (error as { code?: string }).code === 'ER_DUP_ENTRY';
}

export const authService = {
  /** Creates a CUSTOMER account. Staff and admin roles can only be granted by an admin. */
  async register(input: RegisterInput): Promise<UserRecord> {
    if (await usersRepository.findByEmail(input.email)) {
      throw conflict(
        'EMAIL_TAKEN',
        'An account with this email already exists. Try signing in instead.',
      );
    }
    const passwordHash = await hashPassword(input.password);
    let userId: number;
    try {
      userId = await usersRepository.create({
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone ?? null,
        role: 'CUSTOMER',
      });
    } catch (error) {
      // Two simultaneous sign-ups with the same email: the unique index decides.
      if (isDuplicateKey(error)) {
        throw conflict(
          'EMAIL_TAKEN',
          'An account with this email already exists. Try signing in instead.',
        );
      }
      throw error;
    }
    const user = await usersRepository.findById(userId);
    if (!user) throw new Error('User disappeared right after creation');
    return user;
  },

  /**
   * Verifies credentials with a constant-shape response: unknown emails and wrong
   * passwords produce the same error, and unknown emails still spend hashing time.
   */
  async authenticate({ email, password }: LoginInput): Promise<UserRecord> {
    const user = await usersRepository.findByEmail(email);
    if (!user) {
      await verifyAgainstDummy(password);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(user.passwordHash, password))) throw invalidCredentials();
    if (!user.isActive) {
      throw new HttpError(
        403,
        'ACCOUNT_DISABLED',
        'This account has been disabled. Please contact the restaurant.',
      );
    }
    await usersRepository.recordLogin(user.id);
    return user;
  },
};

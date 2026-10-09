import type { AddressData, ChangePasswordInput, UpdateProfileInput } from '@ember-olive/shared';
import { withTransaction } from '../../db/pool.js';
import { conflict, HttpError, notFound } from '../../lib/http-error.js';
import { sessionStore } from '../../session/session.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { addressesRepository } from './addresses.repository.js';
import { usersRepository } from './users.repository.js';

export const MAX_ADDRESSES = 10;

export const usersService = {
  async updateProfile(userId: number, input: UpdateProfileInput) {
    await usersRepository.updateProfile(userId, input);
    const user = await usersRepository.findById(userId);
    if (!user) throw notFound('Account not found.');
    return user;
  },

  /**
   * Changes the password after verifying the current one, then signs the user out of
   * every OTHER device, since a password change usually means "I want to lock others out".
   */
  async changePassword(userId: number, currentSessionId: string, input: ChangePasswordInput) {
    const user = await usersRepository.findById(userId);
    if (!user) throw notFound('Account not found.');
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new HttpError(422, 'VALIDATION_ERROR', 'Your current password is not correct.', [
        { path: 'currentPassword', message: 'Your current password is not correct.' },
      ]);
    }
    await usersRepository.updatePasswordHash(userId, await hashPassword(input.newPassword));
    await sessionStore.destroyAllForUser(userId, currentSessionId);
  },

  listAddresses(userId: number) {
    return addressesRepository.listForUser(userId);
  },

  async createAddress(userId: number, data: AddressData) {
    return withTransaction(async (connection) => {
      const count = await addressesRepository.countForUser(userId, connection);
      if (count >= MAX_ADDRESSES) {
        throw conflict(
          'ADDRESS_LIMIT',
          `You can save up to ${MAX_ADDRESSES} addresses. Remove one first.`,
        );
      }
      const makeDefault = data.isDefault || count === 0;
      const id = await addressesRepository.insert(connection, userId, {
        ...data,
        isDefault: makeDefault,
      });
      if (makeDefault) await addressesRepository.clearDefault(connection, userId, id);
      return (await addressesRepository.findOwned(userId, id, connection))!;
    });
  },

  async updateAddress(userId: number, id: number, data: AddressData) {
    return withTransaction(async (connection) => {
      const existing = await addressesRepository.findOwned(userId, id, connection);
      if (!existing) throw notFound('Address not found.');
      await addressesRepository.update(connection, userId, id, data);
      if (data.isDefault) await addressesRepository.clearDefault(connection, userId, id);
      await addressesRepository.ensureDefault(connection, userId);
      return (await addressesRepository.findOwned(userId, id, connection))!;
    });
  },

  async deleteAddress(userId: number, id: number) {
    await withTransaction(async (connection) => {
      const existing = await addressesRepository.findOwned(userId, id, connection);
      if (!existing) throw notFound('Address not found.');
      await addressesRepository.softDelete(connection, userId, id);
      await addressesRepository.ensureDefault(connection, userId);
    });
  },
};

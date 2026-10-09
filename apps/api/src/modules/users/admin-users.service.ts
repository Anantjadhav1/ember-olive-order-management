import type { AdminUpdateUserInput, Role } from '@ember-olive/shared';
import { conflict, notFound } from '../../lib/http-error.js';
import { sessionStore } from '../../session/session.js';
import { usersRepository } from './users.repository.js';

export const adminUsersService = {
  list(filters: { search?: string; role?: Role; page: number; pageSize: number }) {
    return usersRepository.list(filters);
  },

  /**
   * Changes a user's role or active flag. Administrators cannot demote or deactivate
   * themselves (so the system always keeps at least the acting admin). Any change to
   * access revokes the user's existing sessions so it applies immediately.
   */
  async update(actorId: number, userId: number, changes: AdminUpdateUserInput) {
    const user = await usersRepository.findById(userId);
    if (!user) throw notFound('User not found.');
    if (userId === actorId) {
      throw conflict(
        'SELF_CHANGE',
        'You cannot change your own role or deactivate your own account.',
      );
    }
    await usersRepository.updateAccess(userId, changes);
    if ((changes.role && changes.role !== user.role) || changes.isActive === false) {
      await sessionStore.destroyAllForUser(userId);
    }
    return (await usersRepository.findAdminById(userId))!;
  },
};

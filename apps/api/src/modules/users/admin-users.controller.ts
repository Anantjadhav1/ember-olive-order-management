import type { AdminUpdateUserInput, Role } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { adminUsersService } from './admin-users.service.js';

export const adminUsersController = {
  list: (async (_req, res) => {
    const query = res.locals.query as {
      search?: string;
      role?: Role;
      page: number;
      pageSize: number;
    };
    const { users, total } = await adminUsersService.list(query);
    res.json({
      data: users,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = res.locals.params as { id: number };
    const user = await adminUsersService.update(req.user!.id, id, req.body as AdminUpdateUserInput);
    req.log.info({ userId: id, changes: req.body, by: req.user!.id }, 'User access changed');
    res.json({ data: user });
  }) satisfies RequestHandler,
};

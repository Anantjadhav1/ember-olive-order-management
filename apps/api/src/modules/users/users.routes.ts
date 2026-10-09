import {
  addressInputSchema,
  changePasswordSchema,
  idParamSchema,
  updateProfileSchema,
} from '@ember-olive/shared';
import { Router } from 'express';
import { validate } from '../../lib/validation.js';
import { requireAuth } from '../../middleware/auth.js';
import { usersController } from './users.controller.js';

/** Everything here acts on the signed-in user only ("me"): no user id is ever accepted. */
export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get('/me', usersController.me);
usersRouter.patch('/me', validate('body', updateProfileSchema), usersController.updateProfile);
usersRouter.post(
  '/me/password',
  validate('body', changePasswordSchema),
  usersController.changePassword,
);

usersRouter.get('/me/addresses', usersController.listAddresses);
usersRouter.post(
  '/me/addresses',
  validate('body', addressInputSchema),
  usersController.createAddress,
);
usersRouter.patch(
  '/me/addresses/:id',
  validate('params', idParamSchema),
  validate('body', addressInputSchema),
  usersController.updateAddress,
);
usersRouter.delete(
  '/me/addresses/:id',
  validate('params', idParamSchema),
  usersController.deleteAddress,
);

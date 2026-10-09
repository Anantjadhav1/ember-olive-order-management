import type { AddressData, ChangePasswordInput, UpdateProfileInput } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { rotateCsrfToken } from '../../lib/session-helpers.js';
import { toUserDto } from './users.repository.js';
import { usersService } from './users.service.js';

const userId = (req: Parameters<RequestHandler>[0]) => req.user!.id;
const addressId = (res: Parameters<RequestHandler>[1]) => (res.locals.params as { id: number }).id;

export const usersController = {
  me: ((req, res) => {
    res.json({ data: toUserDto(req.user!) });
  }) satisfies RequestHandler,

  updateProfile: (async (req, res) => {
    const user = await usersService.updateProfile(userId(req), req.body as UpdateProfileInput);
    res.json({ data: toUserDto(user) });
  }) satisfies RequestHandler,

  changePassword: (async (req, res) => {
    await usersService.changePassword(userId(req), req.sessionID, req.body as ChangePasswordInput);
    const csrfToken = await rotateCsrfToken(req);
    req.log.info({ userId: userId(req) }, 'Password changed; other sessions revoked');
    res.json({ data: { csrfToken } });
  }) satisfies RequestHandler,

  listAddresses: (async (req, res) => {
    res.json({ data: await usersService.listAddresses(userId(req)) });
  }) satisfies RequestHandler,

  createAddress: (async (req, res) => {
    const address = await usersService.createAddress(userId(req), req.body as AddressData);
    res.status(201).json({ data: address });
  }) satisfies RequestHandler,

  updateAddress: (async (req, res) => {
    const address = await usersService.updateAddress(
      userId(req),
      addressId(res),
      req.body as AddressData,
    );
    res.json({ data: address });
  }) satisfies RequestHandler,

  deleteAddress: (async (req, res) => {
    await usersService.deleteAddress(userId(req), addressId(res));
    res.status(204).end();
  }) satisfies RequestHandler,
};

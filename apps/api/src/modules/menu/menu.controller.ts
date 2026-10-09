import type { AdminMenuQuery, MenuItemData, MenuQuery } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { menuService } from './menu.service.js';

const idOf = (res: Parameters<RequestHandler>[1]) => (res.locals.params as { id: number }).id;

export const menuController = {
  list: (async (_req, res) => {
    res.json(await menuService.listPublic(res.locals.query as MenuQuery));
  }) satisfies RequestHandler,

  detail: (async (req, res) => {
    res.json({ data: await menuService.getPublic(String(req.params.slug)) });
  }) satisfies RequestHandler,

  adminList: (async (_req, res) => {
    res.json(await menuService.listAdmin(res.locals.query as AdminMenuQuery));
  }) satisfies RequestHandler,

  adminDetail: (async (_req, res) => {
    res.json({ data: await menuService.getAdmin(idOf(res)) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const item = await menuService.create(req.body as MenuItemData);
    req.log.info({ menuItemId: item.id, by: req.user?.id }, 'Dish created');
    res.status(201).json({ data: item });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const item = await menuService.update(idOf(res), req.body as MenuItemData);
    req.log.info({ menuItemId: item.id, by: req.user?.id }, 'Dish updated');
    res.json({ data: item });
  }) satisfies RequestHandler,

  setAvailability: (async (req, res) => {
    const { isAvailable } = req.body as { isAvailable: boolean };
    const item = await menuService.setAvailability(idOf(res), isAvailable);
    req.log.info(
      { menuItemId: item.id, isAvailable, by: req.user?.id },
      'Dish availability changed',
    );
    res.json({ data: item });
  }) satisfies RequestHandler,

  archive: (async (req, res) => {
    await menuService.archive(idOf(res));
    req.log.info({ menuItemId: idOf(res), by: req.user?.id }, 'Dish archived');
    res.status(204).end();
  }) satisfies RequestHandler,

  restore: (async (_req, res) => {
    res.json({ data: await menuService.restore(idOf(res)) });
  }) satisfies RequestHandler,
};

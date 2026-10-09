import type { CategoryData } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { categoriesService } from './categories.service.js';

const idOf = (res: Parameters<RequestHandler>[1]) => (res.locals.params as { id: number }).id;

export const categoriesController = {
  listPublic: (async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ data: await categoriesService.listPublic() });
  }) satisfies RequestHandler,

  listAll: (async (_req, res) => {
    res.json({ data: await categoriesService.listAll() });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const category = await categoriesService.create(req.body as CategoryData);
    req.log.info({ categoryId: category.id }, 'Category created');
    res.status(201).json({ data: category });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    res.json({ data: await categoriesService.update(idOf(res), req.body as CategoryData) });
  }) satisfies RequestHandler,

  remove: (async (req, res) => {
    await categoriesService.delete(idOf(res));
    req.log.info({ categoryId: idOf(res) }, 'Category deleted');
    res.status(204).end();
  }) satisfies RequestHandler,
};

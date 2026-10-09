import {
  slugify,
  type AdminMenuQuery,
  type MenuItemData,
  type MenuQuery,
} from '@ember-olive/shared';
import { withTransaction } from '../../db/pool.js';
import { conflict, notFound, validationError } from '../../lib/http-error.js';
import { categoriesRepository } from '../categories/categories.repository.js';
import { menuRepository } from './menu.repository.js';

function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function assertCategory(categoryId: number) {
  if (!(await categoriesRepository.findById(categoryId))) {
    throw validationError([{ path: 'categoryId', message: 'Choose an existing category' }]);
  }
}

async function resolveSlug(data: MenuItemData, exceptId?: number) {
  const slug = data.slug ?? slugify(data.name);
  if (!slug)
    throw validationError([{ path: 'slug', message: 'Could not build a URL slug from the name' }]);
  if (await menuRepository.slugTaken(slug, exceptId)) {
    throw conflict(
      'SLUG_TAKEN',
      `Another dish already uses the URL "/menu/${slug}". Choose a different slug.`,
    );
  }
  return slug;
}

export const menuService = {
  async listPublic(query: MenuQuery) {
    const { items, total } = await menuRepository.listPublic(query);
    return { data: items, meta: pageMeta(query.page, query.pageSize, total) };
  },

  async getPublic(slug: string) {
    const item = await menuRepository.findPublicBySlug(slug);
    if (!item) throw notFound('That dish is not on the menu.');
    return item;
  },

  async listAdmin(query: AdminMenuQuery) {
    const { items, total } = await menuRepository.listAdmin(query);
    return { data: items, meta: pageMeta(query.page, query.pageSize, total) };
  },

  async getAdmin(id: number) {
    const item = await menuRepository.findAdminById(id);
    if (!item) throw notFound('Dish not found.');
    return item;
  },

  /** Creates a dish and its option groups atomically. */
  async create(data: MenuItemData) {
    await assertCategory(data.categoryId);
    const slug = await resolveSlug(data);
    const id = await withTransaction(async (connection) => {
      const itemId = await menuRepository.insert(connection, data, slug);
      await menuRepository.syncOptionGroups(connection, itemId, data.optionGroups);
      return itemId;
    });
    return (await menuRepository.findAdminById(id))!;
  },

  async update(id: number, data: MenuItemData) {
    if (!(await menuRepository.findAdminById(id))) throw notFound('Dish not found.');
    await assertCategory(data.categoryId);
    const slug = await resolveSlug(data, id);
    await withTransaction(async (connection) => {
      await menuRepository.update(connection, id, data, slug);
      await menuRepository.syncOptionGroups(connection, id, data.optionGroups);
    });
    return (await menuRepository.findAdminById(id))!;
  },

  async setAvailability(id: number, isAvailable: boolean) {
    const updated = await menuRepository.setAvailability(id, isAvailable);
    if (!updated) throw notFound('Dish not found (or archived).');
    return (await menuRepository.findAdminById(id))!;
  },

  /** Archiving hides a dish everywhere but keeps it linked to historical orders. */
  async archive(id: number) {
    if (!(await menuRepository.findAdminById(id))) throw notFound('Dish not found.');
    await menuRepository.archive(id);
  },

  async restore(id: number) {
    if (!(await menuRepository.findAdminById(id))) throw notFound('Dish not found.');
    await menuRepository.restore(id);
    return (await menuRepository.findAdminById(id))!;
  },
};

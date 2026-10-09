import { slugify, type CategoryData } from '@ember-olive/shared';
import { conflict, notFound } from '../../lib/http-error.js';
import { categoriesRepository } from './categories.repository.js';

function duplicateField(error: unknown): 'slug' | 'name' | null {
  const { code, message } = error as { code?: string; message?: string };
  if (code !== 'ER_DUP_ENTRY') return null;
  return message?.includes('uq_categories_name') ? 'name' : 'slug';
}

function toConflict(field: 'slug' | 'name') {
  return conflict(
    field === 'name' ? 'CATEGORY_NAME_TAKEN' : 'CATEGORY_SLUG_TAKEN',
    field === 'name'
      ? 'A category with this name already exists.'
      : 'A category with this URL slug already exists.',
  );
}

export const categoriesService = {
  listPublic: () => categoriesRepository.listActive(),
  listAll: () => categoriesRepository.listAll(),

  async create(data: CategoryData) {
    const slug = data.slug ?? slugify(data.name);
    try {
      const id = await categoriesRepository.create({ ...data, slug });
      return (await categoriesRepository.findById(id))!;
    } catch (error) {
      const field = duplicateField(error);
      if (field) throw toConflict(field);
      throw error;
    }
  },

  async update(id: number, data: CategoryData) {
    if (!(await categoriesRepository.findById(id))) throw notFound('Category not found.');
    const slug = data.slug ?? slugify(data.name);
    try {
      await categoriesRepository.update(id, { ...data, slug });
    } catch (error) {
      const field = duplicateField(error);
      if (field) throw toConflict(field);
      throw error;
    }
    return (await categoriesRepository.findById(id))!;
  },

  /**
   * Only empty categories can be deleted. Categories that still hold dishes (even archived
   * ones, which keep order history linked) should be deactivated instead.
   */
  async delete(id: number) {
    if (!(await categoriesRepository.findById(id))) throw notFound('Category not found.');
    const items = await categoriesRepository.countAllItems(id);
    if (items > 0) {
      throw conflict(
        'CATEGORY_NOT_EMPTY',
        `This category still contains ${items} dish${items === 1 ? '' : 'es'}. Move them or hide the category instead.`,
      );
    }
    await categoriesRepository.delete(id);
  },
};

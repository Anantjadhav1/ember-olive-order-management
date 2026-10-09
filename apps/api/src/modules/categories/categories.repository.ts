import type { CategoryData, CategoryDto } from '@ember-olive/shared';
import { pool, run, select, selectOne } from '../../db/pool.js';

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  item_count: number;
}

const toDto = (row: CategoryRow): CategoryDto => ({
  id: Number(row.id),
  name: row.name,
  slug: row.slug,
  description: row.description,
  sortOrder: Number(row.sort_order),
  isActive: Boolean(row.is_active),
  itemCount: Number(row.item_count ?? 0),
});

const SELECT_WITH_COUNT = `
  SELECT c.id, c.name, c.slug, c.description, c.sort_order, c.is_active,
         (SELECT COUNT(*) FROM menu_items mi WHERE mi.category_id = c.id AND mi.archived_at IS NULL) AS item_count
    FROM categories c`;

export const categoriesRepository = {
  async listActive() {
    const rows = await select<CategoryRow>(
      pool,
      `${SELECT_WITH_COUNT} WHERE c.is_active = 1 ORDER BY c.sort_order, c.name`,
    );
    return rows.map(toDto);
  },

  async listAll() {
    const rows = await select<CategoryRow>(
      pool,
      `${SELECT_WITH_COUNT} ORDER BY c.sort_order, c.name`,
    );
    return rows.map(toDto);
  },

  async findById(id: number) {
    const row = await selectOne<CategoryRow>(pool, `${SELECT_WITH_COUNT} WHERE c.id = ?`, [id]);
    return row ? toDto(row) : null;
  },

  async create(data: CategoryData & { slug: string }) {
    const result = await run(
      pool,
      'INSERT INTO categories (name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.slug, data.description ?? null, data.sortOrder, data.isActive ? 1 : 0],
    );
    return result.insertId;
  },

  async update(id: number, data: CategoryData & { slug: string }) {
    await run(
      pool,
      'UPDATE categories SET name = ?, slug = ?, description = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [data.name, data.slug, data.description ?? null, data.sortOrder, data.isActive ? 1 : 0, id],
    );
  },

  /** Counts every dish that references the category, including archived ones. */
  async countAllItems(id: number) {
    const [row] = await select<{ count: number }>(
      pool,
      'SELECT COUNT(*) AS count FROM menu_items WHERE category_id = ?',
      [id],
    );
    return Number(row?.count ?? 0);
  },

  async delete(id: number) {
    await run(pool, 'DELETE FROM categories WHERE id = ?', [id]);
  },
};

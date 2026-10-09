import {
  fromMinor,
  toMinor,
  type AdminMenuItemDto,
  type AdminMenuQuery,
  type MenuItemData,
  type MenuItemDetailDto,
  type MenuItemSummaryDto,
  type MenuOptionGroupDto,
  type MenuQuery,
  type SelectionType,
} from '@ember-olive/shared';
import type { PoolConnection } from 'mysql2/promise';
import { pool, run, select, selectOne, type Queryable, type SqlValue } from '../../db/pool.js';

interface MenuItemRow {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  price: string;
  image_url: string | null;
  image_alt: string | null;
  is_vegetarian: number;
  is_vegan: number;
  is_gluten_free: number;
  spice_level: number;
  allergens: string[] | null;
  calories: number | null;
  prep_time_minutes: number;
  is_available: number;
  is_featured: number;
  is_chef_special: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  has_options: number;
  order_count: number | string;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface GroupRow {
  id: number;
  menu_item_id: number;
  name: string;
  selection_type: SelectionType;
  is_required: number;
  min_select: number;
  max_select: number;
}

interface OptionRow {
  id: number;
  group_id: number;
  name: string;
  price_delta: string;
  is_default: number;
  is_available: number;
}

/** Portions sold across all non-cancelled orders: the "popularity" used for sorting. */
const POPULARITY_JOIN = `
  LEFT JOIN (
    SELECT oi.menu_item_id, SUM(oi.quantity) AS qty
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id AND o.status <> 'CANCELLED'
     GROUP BY oi.menu_item_id
  ) pop ON pop.menu_item_id = mi.id`;

const ITEM_SELECT = `
  SELECT mi.id, mi.slug, mi.name, mi.short_description, mi.description, mi.price, mi.image_url, mi.image_alt,
         mi.is_vegetarian, mi.is_vegan, mi.is_gluten_free, mi.spice_level, mi.allergens, mi.calories,
         mi.prep_time_minutes, mi.is_available, mi.is_featured, mi.is_chef_special, mi.archived_at,
         mi.created_at, mi.updated_at,
         c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
         EXISTS (SELECT 1 FROM menu_item_option_groups g WHERE g.menu_item_id = mi.id) AS has_options,
         COALESCE(pop.qty, 0) AS order_count
    FROM menu_items mi
    JOIN categories c ON c.id = mi.category_id
    ${POPULARITY_JOIN}`;

/** ORDER BY clauses come only from this allowlist, never from user input. */
const SORTS: Record<MenuQuery['sort'], string> = {
  popular: 'mi.is_available DESC, order_count DESC, mi.is_featured DESC, mi.name ASC',
  'price-asc': 'mi.is_available DESC, mi.price ASC, mi.name ASC',
  'price-desc': 'mi.is_available DESC, mi.price DESC, mi.name ASC',
  name: 'mi.is_available DESC, mi.name ASC',
};

function likeTerm(term: string) {
  return `%${term.replace(/[\\%_]/g, '\\$&')}%`;
}

function toSummary(row: MenuItemRow): MenuItemSummaryDto {
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    shortDescription: row.short_description,
    priceMinor: toMinor(row.price),
    imageUrl: row.image_url,
    imageAlt: row.image_alt,
    category: { id: Number(row.category_id), name: row.category_name, slug: row.category_slug },
    isVegetarian: Boolean(row.is_vegetarian),
    isVegan: Boolean(row.is_vegan),
    isGlutenFree: Boolean(row.is_gluten_free),
    spiceLevel: Number(row.spice_level),
    isAvailable: Boolean(row.is_available),
    isFeatured: Boolean(row.is_featured),
    isChefSpecial: Boolean(row.is_chef_special),
    hasOptions: Boolean(row.has_options),
    orderCount: Number(row.order_count),
  };
}

function toDetail(row: MenuItemRow, groups: MenuOptionGroupDto[]): MenuItemDetailDto {
  return {
    ...toSummary(row),
    description: row.description,
    allergens: Array.isArray(row.allergens) ? row.allergens : [],
    calories: row.calories === null ? null : Number(row.calories),
    prepTimeMinutes: Number(row.prep_time_minutes),
    optionGroups: groups,
  };
}

function toAdmin(row: MenuItemRow, groups: MenuOptionGroupDto[]): AdminMenuItemDto {
  return {
    ...toDetail(row, groups),
    archivedAt: row.archived_at ? row.archived_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function loadOptionGroups(
  itemIds: number[],
  db: Queryable = pool,
): Promise<Map<number, MenuOptionGroupDto[]>> {
  const result = new Map<number, MenuOptionGroupDto[]>();
  if (!itemIds.length) return result;
  const groups = await select<GroupRow>(
    db,
    `SELECT id, menu_item_id, name, selection_type, is_required, min_select, max_select
       FROM menu_item_option_groups WHERE menu_item_id IN (?) ORDER BY sort_order, id`,
    [itemIds],
  );
  const options = groups.length
    ? await select<OptionRow>(
        db,
        `SELECT id, group_id, name, price_delta, is_default, is_available
           FROM menu_item_options WHERE group_id IN (?) ORDER BY sort_order, id`,
        [groups.map((group) => Number(group.id))],
      )
    : [];
  for (const group of groups) {
    const dto: MenuOptionGroupDto = {
      id: Number(group.id),
      name: group.name,
      selectionType: group.selection_type,
      isRequired: Boolean(group.is_required),
      minSelect: Number(group.min_select),
      maxSelect: Number(group.max_select),
      options: options
        .filter((option) => Number(option.group_id) === Number(group.id))
        .map((option) => ({
          id: Number(option.id),
          name: option.name,
          priceDeltaMinor: toMinor(option.price_delta),
          isDefault: Boolean(option.is_default),
          isAvailable: Boolean(option.is_available),
        })),
    };
    const list = result.get(Number(group.menu_item_id)) ?? [];
    list.push(dto);
    result.set(Number(group.menu_item_id), list);
  }
  return result;
}

function itemValues(data: MenuItemData, slug: string): SqlValue[] {
  return [
    data.categoryId,
    data.name,
    slug,
    data.shortDescription,
    data.description,
    fromMinor(data.priceMinor),
    data.imageUrl,
    data.imageAlt,
    data.isVegetarian ? 1 : 0,
    data.isVegan ? 1 : 0,
    data.isGlutenFree ? 1 : 0,
    data.spiceLevel,
    JSON.stringify(data.allergens),
    data.calories,
    data.prepTimeMinutes,
    data.isAvailable ? 1 : 0,
    data.isFeatured ? 1 : 0,
    data.isChefSpecial ? 1 : 0,
  ];
}

export const menuRepository = {
  async listPublic(query: MenuQuery) {
    const where = ['mi.archived_at IS NULL', 'c.is_active = 1'];
    const params: SqlValue[] = [];
    if (query.category) {
      where.push('c.slug = ?');
      params.push(query.category);
    }
    if (query.search) {
      where.push('(mi.name LIKE ? OR mi.short_description LIKE ? OR mi.description LIKE ?)');
      const term = likeTerm(query.search);
      params.push(term, term, term);
    }
    if (query.diet.includes('vegetarian')) where.push('mi.is_vegetarian = 1');
    if (query.diet.includes('vegan')) where.push('mi.is_vegan = 1');
    if (query.diet.includes('gluten-free')) where.push('mi.is_gluten_free = 1');
    if (query.availableOnly) where.push('mi.is_available = 1');
    if (query.featured !== undefined) where.push(`mi.is_featured = ${query.featured ? 1 : 0}`);
    if (query.chefSpecial !== undefined)
      where.push(`mi.is_chef_special = ${query.chefSpecial ? 1 : 0}`);
    const whereSql = where.join(' AND ');

    const [countRow] = await select<{ total: number }>(
      pool,
      `SELECT COUNT(*) AS total FROM menu_items mi JOIN categories c ON c.id = mi.category_id WHERE ${whereSql}`,
      params,
    );
    const rows = await select<MenuItemRow>(
      pool,
      `${ITEM_SELECT} WHERE ${whereSql} ORDER BY ${SORTS[query.sort]} LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return { items: rows.map(toSummary), total: Number(countRow?.total ?? 0) };
  },

  async findPublicBySlug(slug: string) {
    const row = await selectOne<MenuItemRow>(
      pool,
      `${ITEM_SELECT} WHERE mi.slug = ? AND mi.archived_at IS NULL AND c.is_active = 1`,
      [slug],
    );
    if (!row) return null;
    const groups = await loadOptionGroups([Number(row.id)]);
    return toDetail(row, groups.get(Number(row.id)) ?? []);
  },

  async findAdminById(id: number, db: Queryable = pool) {
    const row = await selectOne<MenuItemRow>(db, `${ITEM_SELECT} WHERE mi.id = ?`, [id]);
    if (!row) return null;
    const groups = await loadOptionGroups([Number(row.id)], db);
    return toAdmin(row, groups.get(Number(row.id)) ?? []);
  },

  async listAdmin(query: AdminMenuQuery) {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (!query.includeArchived) where.push('mi.archived_at IS NULL');
    if (query.categoryId) {
      where.push('mi.category_id = ?');
      params.push(query.categoryId);
    }
    if (query.availability !== 'all')
      where.push(`mi.is_available = ${query.availability === 'available' ? 1 : 0}`);
    if (query.search) {
      where.push('(mi.name LIKE ? OR mi.slug LIKE ?)');
      const term = likeTerm(query.search);
      params.push(term, term);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [countRow] = await select<{ total: number }>(
      pool,
      `SELECT COUNT(*) AS total FROM menu_items mi ${whereSql}`,
      params,
    );
    const rows = await select<MenuItemRow>(
      pool,
      `${ITEM_SELECT} ${whereSql} ORDER BY c.sort_order, mi.name LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    const groups = await loadOptionGroups(rows.map((row) => Number(row.id)));
    return {
      items: rows.map((row) => toAdmin(row, groups.get(Number(row.id)) ?? [])),
      total: Number(countRow?.total ?? 0),
    };
  },

  async slugTaken(slug: string, exceptId?: number) {
    const row = await selectOne<{ id: number }>(
      pool,
      'SELECT id FROM menu_items WHERE slug = ? AND (? IS NULL OR id <> ?)',
      [slug, exceptId ?? null, exceptId ?? null],
    );
    return Boolean(row);
  },

  async insert(connection: PoolConnection, data: MenuItemData, slug: string) {
    const result = await run(
      connection,
      `INSERT INTO menu_items (
         category_id, name, slug, short_description, description, price, image_url, image_alt,
         is_vegetarian, is_vegan, is_gluten_free, spice_level, allergens, calories,
         prep_time_minutes, is_available, is_featured, is_chef_special
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      itemValues(data, slug),
    );
    return result.insertId;
  },

  async update(connection: PoolConnection, id: number, data: MenuItemData, slug: string) {
    await run(
      connection,
      `UPDATE menu_items SET
         category_id = ?, name = ?, slug = ?, short_description = ?, description = ?, price = ?,
         image_url = ?, image_alt = ?, is_vegetarian = ?, is_vegan = ?, is_gluten_free = ?,
         spice_level = ?, allergens = ?, calories = ?, prep_time_minutes = ?, is_available = ?,
         is_featured = ?, is_chef_special = ?
       WHERE id = ?`,
      [...itemValues(data, slug), id],
    );
  },

  /**
   * Makes the stored option groups match `groups`: rows with a known id are updated,
   * new ones inserted, and missing ones deleted. Keeping ids stable means carts that
   * already reference an option stay valid after unrelated edits.
   */
  async syncOptionGroups(
    connection: PoolConnection,
    itemId: number,
    groups: MenuItemData['optionGroups'],
  ) {
    const existingGroups = await select<{ id: number }>(
      connection,
      'SELECT id FROM menu_item_option_groups WHERE menu_item_id = ?',
      [itemId],
    );
    const ownGroupIds = new Set(existingGroups.map((row) => Number(row.id)));
    const keepGroupIds = groups
      .map((group) => group.id)
      .filter((id): id is number => !!id && ownGroupIds.has(id));
    const toDelete = [...ownGroupIds].filter((id) => !keepGroupIds.includes(id));
    if (toDelete.length) {
      await run(connection, 'DELETE FROM menu_item_option_groups WHERE id IN (?)', [toDelete]);
    }

    for (const [groupIndex, group] of groups.entries()) {
      const values: SqlValue[] = [
        group.name,
        group.selectionType,
        group.isRequired ? 1 : 0,
        group.minSelect,
        group.maxSelect,
        groupIndex,
      ];
      let groupId: number;
      if (group.id && ownGroupIds.has(group.id)) {
        groupId = group.id;
        await run(
          connection,
          `UPDATE menu_item_option_groups SET name = ?, selection_type = ?, is_required = ?, min_select = ?,
                  max_select = ?, sort_order = ? WHERE id = ?`,
          [...values, groupId],
        );
      } else {
        const result = await run(
          connection,
          `INSERT INTO menu_item_option_groups (name, selection_type, is_required, min_select, max_select, sort_order, menu_item_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [...values, itemId],
        );
        groupId = result.insertId;
      }

      const existingOptions = await select<{ id: number }>(
        connection,
        'SELECT id FROM menu_item_options WHERE group_id = ?',
        [groupId],
      );
      const ownOptionIds = new Set(existingOptions.map((row) => Number(row.id)));
      const keepOptionIds = group.options
        .map((option) => option.id)
        .filter((id): id is number => !!id && ownOptionIds.has(id));
      const removeOptions = [...ownOptionIds].filter((id) => !keepOptionIds.includes(id));
      if (removeOptions.length) {
        await run(connection, 'DELETE FROM menu_item_options WHERE id IN (?)', [removeOptions]);
      }
      for (const [optionIndex, option] of group.options.entries()) {
        const optionValues: SqlValue[] = [
          option.name,
          fromMinor(option.priceDeltaMinor),
          option.isDefault ? 1 : 0,
          option.isAvailable ? 1 : 0,
          optionIndex,
        ];
        if (option.id && ownOptionIds.has(option.id)) {
          await run(
            connection,
            'UPDATE menu_item_options SET name = ?, price_delta = ?, is_default = ?, is_available = ?, sort_order = ? WHERE id = ?',
            [...optionValues, option.id],
          );
        } else {
          await run(
            connection,
            `INSERT INTO menu_item_options (name, price_delta, is_default, is_available, sort_order, group_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [...optionValues, groupId],
          );
        }
      }
    }
  },

  async setAvailability(id: number, isAvailable: boolean) {
    const result = await run(
      pool,
      'UPDATE menu_items SET is_available = ? WHERE id = ? AND archived_at IS NULL',
      [isAvailable ? 1 : 0, id],
    );
    return result.affectedRows > 0;
  },

  async archive(id: number) {
    await run(
      pool,
      'UPDATE menu_items SET archived_at = UTC_TIMESTAMP(3), is_available = 0 WHERE id = ?',
      [id],
    );
  },

  async restore(id: number) {
    await run(pool, 'UPDATE menu_items SET archived_at = NULL WHERE id = ?', [id]);
  },
};

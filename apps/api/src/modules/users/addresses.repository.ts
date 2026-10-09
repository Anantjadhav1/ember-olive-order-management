import type { AddressData, AddressDto } from '@ember-olive/shared';
import type { PoolConnection } from 'mysql2/promise';
import { pool, run, select, selectOne, type Queryable } from '../../db/pool.js';

interface AddressRow {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  is_default: number;
}

const COLUMNS =
  'id, label, recipient_name, phone, line1, line2, city, state, postal_code, is_default';

export function toAddressDto(row: AddressRow): AddressDto {
  return {
    id: Number(row.id),
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    isDefault: Boolean(row.is_default),
  };
}

export const addressesRepository = {
  async listForUser(userId: number, db: Queryable = pool) {
    const rows = await select<AddressRow>(
      db,
      `SELECT ${COLUMNS} FROM addresses WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY is_default DESC, created_at DESC`,
      [userId],
    );
    return rows.map(toAddressDto);
  },

  async findOwned(userId: number, id: number, db: Queryable = pool) {
    const row = await selectOne<AddressRow>(
      db,
      `SELECT ${COLUMNS} FROM addresses WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId],
    );
    return row ? toAddressDto(row) : null;
  },

  async countForUser(userId: number, db: Queryable = pool) {
    const [row] = await select<{ count: number }>(
      db,
      'SELECT COUNT(*) AS count FROM addresses WHERE user_id = ? AND deleted_at IS NULL',
      [userId],
    );
    return Number(row?.count ?? 0);
  },

  async insert(connection: PoolConnection, userId: number, data: AddressData) {
    const result = await run(
      connection,
      `INSERT INTO addresses (user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.label,
        data.recipientName,
        data.phone,
        data.line1,
        data.line2 ?? null,
        data.city,
        data.state,
        data.postalCode,
        data.isDefault ? 1 : 0,
      ],
    );
    return result.insertId;
  },

  async update(connection: PoolConnection, userId: number, id: number, data: AddressData) {
    await run(
      connection,
      `UPDATE addresses SET label = ?, recipient_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?,
              state = ?, postal_code = ?, is_default = ?
        WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [
        data.label,
        data.recipientName,
        data.phone,
        data.line1,
        data.line2 ?? null,
        data.city,
        data.state,
        data.postalCode,
        data.isDefault ? 1 : 0,
        id,
        userId,
      ],
    );
  },

  async clearDefault(connection: PoolConnection, userId: number, exceptId: number) {
    await run(connection, 'UPDATE addresses SET is_default = 0 WHERE user_id = ? AND id <> ?', [
      userId,
      exceptId,
    ]);
  },

  async softDelete(connection: PoolConnection, userId: number, id: number) {
    await run(
      connection,
      'UPDATE addresses SET deleted_at = UTC_TIMESTAMP(3), is_default = 0 WHERE id = ? AND user_id = ?',
      [id, userId],
    );
  },

  /** Promotes the most recently created remaining address to default, if none is default. */
  async ensureDefault(connection: PoolConnection, userId: number) {
    const [row] = await select<{ count: number }>(
      connection,
      'SELECT COUNT(*) AS count FROM addresses WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1',
      [userId],
    );
    if (Number(row?.count ?? 0) > 0) return;
    await run(
      connection,
      `UPDATE addresses SET is_default = 1 WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
  },
};

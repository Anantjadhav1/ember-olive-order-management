import type { AdminUserDto, Role, UserDto } from '@ember-olive/shared';
import { pool, run, select, selectOne, type Queryable } from '../../db/pool.js';

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string | null;
  role: Role;
  is_active: number;
  last_login_at: Date | null;
  created_at: Date;
}

export interface UserRecord extends UserDto {
  passwordHash: string;
  isActive: boolean;
}

function toRecord(row: UserRow): UserRecord {
  return {
    id: Number(row.id),
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at.toISOString(),
    passwordHash: row.password_hash,
    isActive: Boolean(row.is_active),
  };
}

export function toUserDto(user: UserRecord): UserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

const ADMIN_COLUMNS = `u.id, u.email, u.password_hash, u.full_name, u.phone, u.role, u.is_active,
  u.last_login_at, u.created_at, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count`;

function toAdminDto(row: UserRow & { order_count: number }): AdminUserDto {
  return {
    ...toUserDto(toRecord(row)),
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at ? row.last_login_at.toISOString() : null,
    orderCount: Number(row.order_count),
  };
}

const USER_COLUMNS =
  'id, email, password_hash, full_name, phone, role, is_active, last_login_at, created_at';

export const usersRepository = {
  async findByEmail(email: string, db: Queryable = pool) {
    const row = await selectOne<UserRow>(db, `SELECT ${USER_COLUMNS} FROM users WHERE email = ?`, [
      email,
    ]);
    return row ? toRecord(row) : null;
  },

  async findById(id: number, db: Queryable = pool) {
    const row = await selectOne<UserRow>(db, `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [
      id,
    ]);
    return row ? toRecord(row) : null;
  },

  async create(
    input: {
      email: string;
      passwordHash: string;
      fullName: string;
      phone: string | null;
      role?: Role;
    },
    db: Queryable = pool,
  ) {
    const result = await run(
      db,
      'INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?)',
      [input.email, input.passwordHash, input.fullName, input.phone, input.role ?? 'CUSTOMER'],
    );
    return result.insertId;
  },

  async recordLogin(id: number) {
    await run(pool, 'UPDATE users SET last_login_at = UTC_TIMESTAMP(3) WHERE id = ?', [id]);
  },

  async updateProfile(id: number, input: { fullName: string; phone: string | null }) {
    await run(pool, 'UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      input.fullName,
      input.phone,
      id,
    ]);
  },

  async updatePasswordHash(id: number, passwordHash: string) {
    await run(pool, 'UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
  },

  async list(filters: { search?: string; role?: Role; page: number; pageSize: number }) {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filters.role) {
      where.push('u.role = ?');
      params.push(filters.role);
    }
    if (filters.search) {
      where.push('(u.email LIKE ? OR u.full_name LIKE ?)');
      const term = `%${filters.search.replace(/[\\%_]/g, '\\$&')}%`;
      params.push(term, term);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [countRow] = await select<{ total: number }>(
      pool,
      `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
      params,
    );
    const rows = await select<UserRow & { order_count: number }>(
      pool,
      `SELECT ${ADMIN_COLUMNS}
         FROM users u ${whereSql}
        ORDER BY FIELD(u.role, 'ADMIN', 'STAFF', 'CUSTOMER'), u.full_name
        LIMIT ? OFFSET ?`,
      [...params, filters.pageSize, (filters.page - 1) * filters.pageSize],
    );
    return { users: rows.map(toAdminDto), total: Number(countRow?.total ?? 0) };
  },

  async findAdminById(id: number) {
    const row = await selectOne<UserRow & { order_count: number }>(
      pool,
      `SELECT ${ADMIN_COLUMNS} FROM users u WHERE u.id = ?`,
      [id],
    );
    return row ? toAdminDto(row) : null;
  },

  async updateAccess(id: number, changes: { role?: Role; isActive?: boolean }) {
    const sets: string[] = [];
    const params: Array<string | number> = [];
    if (changes.role) {
      sets.push('role = ?');
      params.push(changes.role);
    }
    if (changes.isActive !== undefined) {
      sets.push('is_active = ?');
      params.push(changes.isActive ? 1 : 0);
    }
    if (!sets.length) return;
    await run(pool, `UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  },
};

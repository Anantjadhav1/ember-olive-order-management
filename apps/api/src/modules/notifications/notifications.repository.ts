import type { NotificationDto } from '@ember-olive/shared';
import { pool, run, select } from '../../db/pool.js';

interface NotificationRow {
  id: number;
  type: string;
  title: string;
  body: string;
  order_number: string | null;
  read_at: Date | null;
  created_at: Date;
}

const toDto = (row: NotificationRow): NotificationDto => ({
  id: Number(row.id),
  type: row.type,
  title: row.title,
  body: row.body,
  orderNumber: row.order_number,
  readAt: row.read_at ? row.read_at.toISOString() : null,
  createdAt: row.created_at.toISOString(),
});

export const notificationsRepository = {
  async listForUser(userId: number, limit: number) {
    const rows = await select<NotificationRow>(
      pool,
      `SELECT n.id, n.type, n.title, n.body, o.order_number, n.read_at, n.created_at
         FROM notifications n LEFT JOIN orders o ON o.id = n.order_id
        WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC LIMIT ?`,
      [userId, limit],
    );
    return rows.map(toDto);
  },

  async unreadCount(userId: number) {
    const [row] = await select<{ count: number }>(
      pool,
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL',
      [userId],
    );
    return Number(row?.count ?? 0);
  },

  async markAllRead(userId: number) {
    await run(
      pool,
      'UPDATE notifications SET read_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND read_at IS NULL',
      [userId],
    );
  },

  /** Returns false when the notification does not exist or belongs to someone else. */
  async markRead(userId: number, id: number) {
    const result = await run(
      pool,
      'UPDATE notifications SET read_at = COALESCE(read_at, UTC_TIMESTAMP(3)) WHERE id = ? AND user_id = ?',
      [id, userId],
    );
    return result.affectedRows > 0;
  },
};

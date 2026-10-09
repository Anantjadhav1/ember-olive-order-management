import session, { type SessionData } from 'express-session';
import type { Pool } from 'mysql2/promise';
import { run, select, selectOne } from '../db/pool.js';
import { domainEvents } from '../realtime/events.js';

type Callback = (error?: unknown) => void;

/**
 * Persists express-session data in the `sessions` table.
 *
 * - Survives API restarts and works with several API instances (unlike MemoryStore).
 * - Stores the owning user id, so all of a user's sessions can be revoked at once
 *   (after a password change or when an administrator deactivates the account).
 * - Expired rows are ignored on read and cleaned up periodically.
 */
export class MySqlSessionStore extends session.Store {
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor(
    private readonly db: Pool,
    private readonly ttlMs: number,
    cleanupIntervalMs = 15 * 60_000,
  ) {
    super();
    this.cleanupTimer = setInterval(
      () => void this.clearExpired().catch(() => undefined),
      cleanupIntervalMs,
    );
    this.cleanupTimer.unref();
  }

  private expiryOf(sessionData: SessionData) {
    const cookieExpiry = sessionData.cookie?.expires;
    return cookieExpiry ? new Date(cookieExpiry) : new Date(Date.now() + this.ttlMs);
  }

  override get(sid: string, callback: (error: unknown, session?: SessionData | null) => void) {
    selectOne<{ data: string }>(
      this.db,
      'SELECT data FROM sessions WHERE session_id = ? AND expires_at > UTC_TIMESTAMP(3)',
      [sid],
    )
      .then((row) => callback(null, row ? (JSON.parse(row.data) as SessionData) : null))
      .catch((error: unknown) => callback(error));
  }

  override set(sid: string, sessionData: SessionData, callback?: Callback) {
    run(
      this.db,
      `INSERT INTO sessions (session_id, user_id, data, expires_at) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), data = VALUES(data), expires_at = VALUES(expires_at)`,
      [sid, sessionData.userId ?? null, JSON.stringify(sessionData), this.expiryOf(sessionData)],
    )
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  override touch(sid: string, sessionData: SessionData, callback?: Callback) {
    run(this.db, 'UPDATE sessions SET expires_at = ? WHERE session_id = ?', [
      this.expiryOf(sessionData),
      sid,
    ])
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  override destroy(sid: string, callback?: Callback) {
    run(this.db, 'DELETE FROM sessions WHERE session_id = ?', [sid])
      .then(() => {
        // Lets the realtime layer close sockets that were opened with this session.
        domainEvents.emit('session:ended', { sid });
        callback?.();
      })
      .catch((error: unknown) => callback?.(error));
  }

  /** Revokes every session belonging to a user, optionally keeping the current one. */
  async destroyAllForUser(userId: number, exceptSid?: string) {
    if (exceptSid) {
      await run(this.db, 'DELETE FROM sessions WHERE user_id = ? AND session_id <> ?', [
        userId,
        exceptSid,
      ]);
    } else {
      await run(this.db, 'DELETE FROM sessions WHERE user_id = ?', [userId]);
    }
    domainEvents.emit('user:sessions-revoked', { userId, exceptSid });
  }

  async countForUser(userId: number) {
    const rows = await select<{ count: number }>(
      this.db,
      'SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND expires_at > UTC_TIMESTAMP(3)',
      [userId],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async clearExpired() {
    await run(this.db, 'DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP(3)');
  }

  close() {
    clearInterval(this.cleanupTimer);
  }
}

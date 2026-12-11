/** D1 storage for server/lists.mjs: one row per user, saved only if no other device saved first. */
export interface ListsRecord { updatedAt: number; data: unknown }

export function d1ListsStore(db: D1Database) {
  return {
    async get(userId: string): Promise<ListsRecord | null> {
      const row = await db.prepare(`select updated_at, data from user_lists where user_id = ?`).bind(userId).first<{ updated_at: number; data: string }>();
      return row ? { updatedAt: row.updated_at, data: JSON.parse(row.data) } : null;
    },
    /** Check and write in one statement, so two devices saving at once can't overwrite each other. */
    async put(userId: string, rec: ListsRecord, expectedAt: number): Promise<boolean> {
      const data = JSON.stringify(rec.data);
      const r = expectedAt === 0
        ? await db.prepare(`insert into user_lists (user_id, updated_at, data) values (?, ?, ?) on conflict (user_id) do nothing`).bind(userId, rec.updatedAt, data).run()
        : await db.prepare(`update user_lists set updated_at = ?, data = ? where user_id = ? and updated_at = ?`).bind(rec.updatedAt, data, userId, expectedAt).run();
      return r.meta.changes === 1;
    },
  };
}

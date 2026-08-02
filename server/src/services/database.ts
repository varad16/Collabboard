import { Pool } from "pg";

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/collabboard",
  max: 20,
  idleTimeoutMillis: 30000,
});

export async function ensureBoard(boardId: string, name?: string): Promise<void> {
  await pool.query(
    `INSERT INTO boards (id, name) VALUES ($1, $2)
     ON CONFLICT (id) DO NOTHING`,
    [boardId, name || "Untitled Board"]
  );
}

export async function saveSnapshot(
  boardId: string,
  snapshot: Buffer
): Promise<void> {
  await pool.query(
    `INSERT INTO board_snapshots (board_id, snapshot) VALUES ($1, $2)`,
    [boardId, snapshot]
  );
  await pool.query(
    `UPDATE boards SET updated_at = NOW() WHERE id = $1`,
    [boardId]
  );
  // Keep only the latest 10 snapshots per board
  await pool.query(
    `DELETE FROM board_snapshots
     WHERE board_id = $1
       AND id NOT IN (
         SELECT id FROM board_snapshots
         WHERE board_id = $1
         ORDER BY created_at DESC
         LIMIT 10
       )`,
    [boardId]
  );
}

export async function loadLatestSnapshot(
  boardId: string
): Promise<Buffer | null> {
  const result = await pool.query(
    `SELECT snapshot FROM board_snapshots
     WHERE board_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
    [boardId]
  );
  return result.rows.length > 0 ? result.rows[0].snapshot : null;
}

export async function listBoards(): Promise<
  Array<{ id: string; name: string; updated_at: Date }>
> {
  const result = await pool.query(
    `SELECT id, name, updated_at FROM boards ORDER BY updated_at DESC LIMIT 50`
  );
  return result.rows;
}

export { pool };

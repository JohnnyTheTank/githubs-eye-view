import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Runs one query on a downloaded SQLite database. node:sqlite needs a file to open, so it is written to a temp folder. */
export async function querySqlite<T = any>(bytes: Uint8Array, sql: string): Promise<T[]> {
  const { DatabaseSync } = await import("node:sqlite");
  const dir = await mkdtemp(join(tmpdir(), "eye-sqlite-"));
  try {
    const file = join(dir, "data.db");
    await writeFile(file, bytes);
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return db.prepare(sql).all() as T[];
    } finally {
      db.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

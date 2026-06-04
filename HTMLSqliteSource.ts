import { Readable } from "node:stream";
import Database from "better-sqlite3";

export function createHTMLSqliteSource(
  dbPath: string,
  table: string,
): Readable {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  const stmt = db.prepare(`SELECT fetchedHtml FROM ${table}`);

  let iterator: IterableIterator<unknown> | null = null;

  return new Readable({
    objectMode: true,
    read() {
      if (!iterator) {
        iterator = stmt.iterate() as IterableIterator<unknown>;
      }
      const result = iterator.next();
      this.push(result.done ? null : (result.value as any).fetchedHtml);
    },
    destroy(err, callback) {
      console.error("Error in HTMLSqliteSource stream:", err);
      db.close();
      callback(err);
    },
  });
}

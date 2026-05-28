import Database from "better-sqlite3";
import * as BetterSqlite3 from "better-sqlite3";
import { Transform, TransformCallback, Writable } from "node:stream";
import { HNPost } from "./scrapeParquet.js";

export default class SqliteSink extends Writable {
  private sqliteDb: BetterSqlite3.Database;

  constructor(
    private sqliteFilename: string,
    private tableName: string,
    private tableSqlStmt: string,
  ) {
    super({ objectMode: true });

    this.sqliteDb = new Database(this.sqliteFilename);
    this.sqliteDb.exec(this.tableSqlStmt);
    this.sqliteDb.pragma("journal_mode = WAL");
  }

  _write(
    post: HNPost,
    encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    const insertStmt = this.sqliteDb.prepare(
      `INSERT INTO ${this.tableName} (id, url, fetchedHtml) VALUES (?, ?, ?)`,
    );

    try {
      insertStmt.run(post.id.toString(), post.url, post.fetchedHtml);
    } catch (err) {
      console.error(`Error inserting post with id ${post.id}:`, err, {
        ...post,
        fetchedHtml: post.fetchedHtml?.slice(0, 100) + "...",
      });
    }

    callback();
  }
}

import { Transform, TransformCallback, Writable } from "node:stream";
import Database, * as BetterSqlite3 from "better-sqlite3";
import { clipLongProps } from "./util.js";

import { HNPost } from "./index.js";

export default class SqliteSink extends Writable {
  private sqliteDb: BetterSqlite3.Database;
  private insertStmt: BetterSqlite3.Statement;

  constructor(
    private sqliteFilename: string,
    private tableName: string,
    private tableSqlStmt: string,
  ) {
    super({ objectMode: true });

    this.sqliteDb = new Database(this.sqliteFilename);
    this.sqliteDb.exec(this.tableSqlStmt);
    this.sqliteDb.pragma("journal_mode = WAL");

    this.insertStmt = this.sqliteDb.prepare(
      `INSERT INTO ${this.tableName} (id, url, fetchedHtml) VALUES (?, ?, ?)`,
    );
  }

  _write(
    post: HNPost,
    encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    try {
      this.insertStmt.run(post.id.toString(), post.url, post.fetchedHtml);
      console.log(`Inserted post with id ${post.id}`);
    } catch (err) {
      console.error(
        `Error inserting post with id ${post.id}:`,
        clipLongProps(post, 30),
      );
      console.error("failed with error: ", err);
    }

    callback();
  }
}

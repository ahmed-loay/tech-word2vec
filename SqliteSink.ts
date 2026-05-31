import Database from "better-sqlite3";
import * as BetterSqlite3 from "better-sqlite3";
import { Transform, TransformCallback, Writable } from "node:stream";
import { HNPost } from "./index.js";

export default class SqliteSink extends Writable {
  private sqliteDb: BetterSqlite3.Database;
  private insertStmt: BetterSqlite3.Statement;

  private clipLongProps = (obj: any, maxLength = 30) => {
    return JSON.stringify(
      obj,
      (key, value) => {
        if (typeof value === "string" && value.length > maxLength) {
          return value.slice(0, maxLength) + "...";
        }
        return value;
      },
      2,
    );
  };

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
        this.clipLongProps(post, 30),
      );
      console.error("failed with error: ", err);
    }

    callback();
  }
}

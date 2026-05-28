// utils/SqliteDedupeFilter.ts
import { Transform, TransformCallback } from "node:stream";
import Database from "better-sqlite3";
import { HNPost } from "./scrapeParquet.js";

export default class SqliteDedupeFilter extends Transform {
  private db: Database.Database;
  private checkStmt: Database.Statement;

  constructor(sqlitePath: string, tableName: string) {
    super({ objectMode: true });
    this.db = new Database(sqlitePath);
    this.checkStmt = this.db.prepare(
      `SELECT 1 FROM ${tableName} WHERE id = ? OR url = ? LIMIT 1`,
    );
  }

  _transform(
    post: HNPost,
    _encoding: BufferEncoding,
    callback: TransformCallback,
  ) {
    const exists = this.checkStmt.get(post.id.toString(), post.url);

    if (!exists) {
      this.push(post);
    } else {
      console.log(`skipped post ${post.id}`);
    }

    callback();
  }
}

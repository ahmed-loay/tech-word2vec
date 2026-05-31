import { Readable, Transform, Writable } from "stream";
import { pipeline } from "stream/promises";
import { DuckDBInstance, DuckDBResult, DuckDBValue } from "@duckdb/node-api";
import { stdout } from "process";

import BatchFetchTransform from "./BatchFetchTransform.js";
import SqliteSink from "./SqliteSink.js";
import SqliteDedupeFilter from "./SqliteDedupeFilter.js";

const FETCH_BATCH_SIZE = 20;

const SQLITE_PATH = "./build/fetched_hn.sqlite";
const SQLITE_TABLE = "posts";
const SQLITE_TABLE_STMT = `
  CREATE TABLE IF NOT EXISTS ${SQLITE_TABLE} (
    id INTEGER PRIMARY KEY,
    title TEXT,
    url TEXT UNIQUE,
    fetchedHtml TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_hnposts_id ON ${SQLITE_TABLE} (id)`;

//AND id < 29392402
const DUCKDB_SELECT_STMT = `
  SELECT id, url, title, type, epoch_ms(time)
  FROM hn
  WHERE type = 1 AND url != '' AND score > 20
  ORDER BY time DESC`;

export type HNPost = {
  id: BigInt;
  url: string;
  title: string;
  type: number;
  time: Date;
  fetchedHtml: string | undefined;
  extractedBodyText: string | undefined;
};

function duckDbRowToHNPost(row: DuckDBValue[]): HNPost {
  return {
    id: row[0] as BigInt,
    url: row[1] as string,
    title: row[2] as string,
    type: row[3] as number,
    time: new Date(Number(row[4] as BigInt)), // date row is converted to epoch millis in select stmt
    fetchedHtml: undefined,
    extractedBodyText: undefined,
  };
}

const instance = await DuckDBInstance.create("output.duckdb");
const conn = await instance.connect();

const stream = await conn.stream(DUCKDB_SELECT_STMT);

async function* duckDbRowGenerator(stream: DuckDBResult) {
  for await (const chunk of stream) {
    for (let row of chunk.getRows()) {
      yield duckDbRowToHNPost(row);
    }
  }
  console.log("FINISHED DUDKCDB STREAM");
}

const rowsStream = Readable.from(duckDbRowGenerator(stream));

// const urlFilter = new Transform({
//   objectMode: true,
//   transform(chunk, encoding, callback) {
//     const row = chunk as DuckDBValue[];
//     callback(null, row[1]);
//   },
// });

// See what's keeping (or not keeping) the event loop alive when it exits
process.on("exit", (code) => {
  console.log(`Exiting with code ${code}`);
});

// Catch any late-arriving unhandled rejections
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
});

setInterval(() => {
  // @ts-ignore
  console.log("Active handles:", (process as any)._getActiveHandles().length);
  // @ts-ignore
  console.log("Active requests:", (process as any)._getActiveRequests().length);
}, 10_000).unref(); // .unref() so this interval itself doesn't keep event loop alive

try {
  await pipeline(
    rowsStream,
    new SqliteDedupeFilter(SQLITE_PATH, SQLITE_TABLE),
    new BatchFetchTransform(FETCH_BATCH_SIZE),
    new SqliteSink(SQLITE_PATH, SQLITE_TABLE, SQLITE_TABLE_STMT),
  );
} catch (err) {
  console.error("Pipeline failed:", err);
}

import { Readable, Transform, Writable } from "stream";
import { pipeline } from "stream/promises";
import { DuckDBInstance, DuckDBResult, DuckDBValue } from "@duckdb/node-api";
import { stdout } from "process";
import fs from "fs";

//@ts-ignore
import lemmatizer from "node-lemmatizer";

import BatchFetchTransform from "./BatchFetchTransform.js";
import SqliteSink from "./SqliteSink.js";
import SqliteDedupeFilter from "./SqliteDedupeFilter.js";

import {
  DUCKDB_SELECT_STMT,
  FETCH_BATCH_SIZE,
  SQLITE_PATH,
  SQLITE_TABLE,
  SQLITE_TABLE_STMT,
} from "./consts.js";

import { createHTMLSqliteSource } from "./HTMLSqliteSource.js";
import MainContentFilter from "./MainContentFilter.js";
import PreprocessingFilter from "./PreprocessingFilter.js";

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

try {
  /*
  await pipeline(
    rowsStream,
    new SqliteDedupeFilter(SQLITE_PATH, SQLITE_TABLE),
    new BatchFetchTransform(FETCH_BATCH_SIZE),
    new SqliteSink(SQLITE_PATH, SQLITE_TABLE, SQLITE_TABLE_STMT),
  );
  */

  await pipeline(
    createHTMLSqliteSource(SQLITE_PATH, SQLITE_TABLE),
    new MainContentFilter(),
    new PreprocessingFilter(),
    fs.createWriteStream("build/training.txt", { encoding: "utf-8" }),
  );

  // await pipeline(
  //   fs.createReadStream("build/training.txt", { encoding: "utf-8" }),
  //   new PreprocessingFilter(),
  //   fs.createWriteStream("build/training_preprocessed.txt", {
  //     encoding: "utf-8",
  //   }),
  // );
} catch (err) {
  console.error("Pipeline failed:", err);
}

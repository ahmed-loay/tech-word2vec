export const FETCH_BATCH_SIZE = 20;

export const SQLITE_PATH = "./build/fetched_hn.sqlite";
export const SQLITE_TABLE = "posts";
export const SQLITE_TABLE_STMT = `
  CREATE TABLE IF NOT EXISTS ${SQLITE_TABLE} (
    id INTEGER PRIMARY KEY,
    title TEXT,
    url TEXT UNIQUE,
    fetchedHtml TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_hnposts_id ON ${SQLITE_TABLE} (id)`;

export const DUCKDB_SELECT_STMT = `
  SELECT id, url, title, type, epoch_ms(time)
  FROM hn
  WHERE type = 1 AND url != '' AND score > 20
  ORDER BY time DESC
  LIMIT 0`;

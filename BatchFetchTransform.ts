import { Transform, TransformCallback } from "node:stream";
import { HNPost } from "./scrapeParquet.js";

export default class BatchFetchTransform extends Transform {
  batch: HNPost[] = [];

  constructor(
    private batchSize: number,
    private fetchTimeoutMs: number = 5000,
  ) {
    super({ objectMode: true });
  }

  private async fetchAndPushBatch(batch: HNPost[]) {
    const fetchedUrlsResults = await Promise.allSettled(
      this.batch.map((row) =>
        fetch(row.url, {
          signal: AbortSignal.timeout(this.fetchTimeoutMs),
        }).then((body) => body.text()),
      ),
    );

    const fetchedUrls = fetchedUrlsResults
      .filter((result) => result.status === "fulfilled")
      .map((result, index) => ({
        ...this.batch[index],
        fetchedHtml: result.value,
      }));

    for (const item of fetchedUrls) {
      this.push(item);
    }
  }

  async _transform(
    post: HNPost,
    encoding: BufferEncoding,
    callback: TransformCallback,
  ): Promise<void> {
    this.batch.push(post);

    if (this.batch.length < this.batchSize) {
      callback();
      return;
    }

    await this.fetchAndPushBatch(this.batch);

    this.batch = [];
    callback();
  }

  async _flush(callback: TransformCallback): Promise<void> {
    if (this.batch.length == 0) {
      callback();
      return;
    }

    await this.fetchAndPushBatch(this.batch);

    this.batch = [];
    callback();
  }
}

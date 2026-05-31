import { Transform, TransformCallback } from "node:stream";
import { HNPost } from "./index.js";
import axios from "axios";

export default class BatchFetchTransform extends Transform {
  batch: HNPost[] = [];

  constructor(
    private batchSize: number,
    private fetchTimeoutMs: number = 5000,
  ) {
    super({ objectMode: true, highWaterMark: batchSize * 2 });
  }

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

  private async fetchAndPushBatch(b: HNPost[], callback: TransformCallback) {
    const fetchedUrlsResults = await Promise.allSettled(
      b.map((row) =>
        axios
          .get(row.url, {
            timeout: this.fetchTimeoutMs,
            validateStatus: (status) => {
              return status == 200;
            },
            headers: {
              Accept: "text/html",
            },
            responseType: "text",
          })
          .then((res) => res.data as string)
          .catch((err) => {
            console.error(
              `Error fetching URL ${row.url}:`,
              this.clipLongProps(
                {
                  message: err.message,
                  code: err.code,
                  status: err.status,
                },
                100,
              ),
            );

            // callback(err as Error);
          }),
      ),
    );

    //enriches posts from batch to their respective fulfilled promises, and converts rejected promises to undefined which get filtered
    const enrichedPosts = fetchedUrlsResults
      .map((result, index) => {
        if (result.status === "fulfilled") {
          //in case for some reason it returns 200 OK and has no html
          if (!result.value) return undefined;

          //this or below?
          //b[index].fetchedHtml = result.value as string;
          //return b[index]
          const enrichedPost: HNPost = {
            ...b[index],
            fetchedHtml: result.value as string,
          };

          return enrichedPost;
        }
        return undefined;
      })
      .filter((p) => !!p);

    console.log(
      "html batch: ",
      enrichedPosts.map((post) => post.fetchedHtml?.slice(0, 10) + "..."),
    );

    // for (const item of fetchedUrls) {
    //   if (item.fetchedHtml) {
    //     try {
    //       console.log(`Fetched HTML: ${item.fetchedHtml.slice(0, 100)}"`);
    //     } catch (err) {
    //       console.error(
    //         `I CAUGHT THE SLICE NOT A FUNC: ${err} for item:`,
    //         item,
    //       );
    //     }
    //     this.push(item);
    //   } else {
    //     console.warn(`Fetched HTML is undefined for URL ${item.url}: ${item}`);
    //   }
    // }

    for (const post of enrichedPosts) {
      this.push(post);
      // callback(null, post);
    }
  }

  async _transform(
    post: HNPost,
    encoding: BufferEncoding,
    callback: TransformCallback,
  ): Promise<void> {
    try {
      this.batch.push(post);

      if (this.batch.length < this.batchSize) {
        callback();
        return;
      }

      await this.fetchAndPushBatch(this.batch, callback);

      this.batch = [];
      callback();
    } catch (err) {
      console.error("Error in BatchFetchTransform:", err);
      callback(err as Error);
      return;
    }
  }

  async _flush(callback: TransformCallback): Promise<void> {
    try {
      if (this.batch.length == 0) {
        callback();
        return;
      }

      await this.fetchAndPushBatch(this.batch, callback);

      this.batch = [];
      callback();
    } catch (err) {
      console.error("Error in _transform:", err);
      callback(err as Error);
      return;
    }
  }

  private async fetchWithTimeout(url: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.fetchTimeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }
}

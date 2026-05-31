import { Transform, TransformCallback } from "node:stream";
import { extractFromHtml } from "@extractus/article-extractor";
export default class MainContextFilter extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  async _transform(
    chunk: any,
    encoding: BufferEncoding,
    callback: TransformCallback,
  ) {}
}

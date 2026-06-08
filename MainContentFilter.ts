import { extractFromHtml } from "@extractus/article-extractor";
import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";

import { parseHTML } from "linkedom";
import { Defuddle } from "defuddle/node";

import { Transform, TransformCallback } from "node:stream";

export default class MainContentFilter extends Transform {
  private virtualConsole = new VirtualConsole();

  constructor() {
    super({ objectMode: true });

    this.virtualConsole.forwardTo(console, { jsdomErrors: "none" });
  }

  async _transform(
    html: string,
    _: BufferEncoding,
    callback: TransformCallback,
  ) {
    try {
      //const dom = new JSDOM(html, { virtualConsole: this.virtualConsole });
      // const article = new Readability(dom.window.document).parse();
      // callback(null, article?.textContent ?? "");

      const { document } = parseHTML(html);
      const result = await Defuddle(document, "", {
        markdown: true,
      });

      callback(null, result.content);
    } catch (err) {
      console.log("Error in MainContentFilter:", err);
      callback(null, "");
    }
  }
}

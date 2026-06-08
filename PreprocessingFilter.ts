import { Transform, TransformCallback } from "node:stream";

import { removeStopWords } from "cdx-stopword-remover";
//@ts-ignore
import lemmatizer from "node-lemmatizer";

const RE_TAGS = /<[^>]*>/g;
const RE_SPACES = /\s+/g;
const RE_MARKDOWN = /\[([^\]]+)\]\([^)]+\)/g;

export default class PreprocessingFilter extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  private nounLemma = (word: string) => {
    const lemmaPartOfSpeechPairs: [string, string][] = lemmatizer.lemmas(word);

    return (lemmaPartOfSpeechPairs.find((r) => r[1] === "verb") ??
      lemmaPartOfSpeechPairs.find((r) => r[1] === "noun") ??
      lemmaPartOfSpeechPairs[0] ??
      "")[0];
  };

  _transform(text: string, _: BufferEncoding, callback: TransformCallback) {
    try {
      const alphabetsOnly = text
        .toLowerCase()
        // .replace(RE_TAGS, "")
        //remove markdown links but keep the text
        .replace(/\[([^\]]*)\]\([^)]+\)/g, "$1")

        .replace(/https?:\/\/\S+/g, "")
        .replace(/[^a-z\s]/gi, "");

      const stemmed = removeStopWords(alphabetsOnly)
        .replace(/\b[a-z]+\b/g, (word) => {
          if (word.length <= 2 || word.length >= 20) return "";
          return this.nounLemma(word);
        })
        .replace(RE_SPACES, " ");

      callback(null, stemmed);
    } catch (err) {
      console.log("Error in PreprocessingFilter:", err);
      callback(null, "");
    }
  }
}

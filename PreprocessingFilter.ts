import { Transform, TransformCallback } from "node:stream";

import { removeStopWords } from "cdx-stopword-remover";
//@ts-ignore
import lemmatizer from "node-lemmatizer";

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
        .replace(/[^a-zA-Z\s]/gi, "")
        .replace(/\s+/g, " ")
        .toLowerCase();

      const withoutStopwords = removeStopWords(alphabetsOnly);

      // console.log(this.nounLemma("rehthr"));

      //stems words to their root form, returning words as is if they cannot be stemmed
      const stemmed = withoutStopwords
        .split(" ")
        .map((word) => this.nounLemma(word))
        .join(" ");

      callback(null, stemmed);
    } catch (err) {
      console.log("Error in PreprocessingFilter:", err);
      callback(null, "");
    }
  }
}

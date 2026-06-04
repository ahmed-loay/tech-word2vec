import { Readable } from "node:stream";

export default class PostsDuckdbSource extends Readable {
  constructor() {
    super({ objectMode: true });
  }

  _read() {}
}

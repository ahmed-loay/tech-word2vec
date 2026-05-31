export function clipLongProps(obj: any, maxLength = 30) {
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
}

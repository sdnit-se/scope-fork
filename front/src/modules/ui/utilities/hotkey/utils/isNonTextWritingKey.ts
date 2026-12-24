export const isNonTextWritingKey = (key: string) =>
  Array.from(key).length !== 1;

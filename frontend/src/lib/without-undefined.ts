/**
 * 値が undefined の欄を除く。省略できる欄を持つ値を、ほかの値の上に重ねるときに使う。
 * そのまま重ねると、TypeScript は「省略した欄」と「undefined を入れた欄」を区別しないので、
 * undefined で上書きしても型では気づけない。
 */
export function withoutUndefined<T extends object>(fields: Partial<T>): Partial<T> {
  // Object.fromEntries は欄の型を失う。欄を除くだけで値は変えないので、元の型に戻してよい
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

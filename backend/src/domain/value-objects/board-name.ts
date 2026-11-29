import { type Brand, createBrand } from "./utils/brand.js";
import { ensure } from "./utils/rule-violation.js";

const MAX_LENGTH = 100;

/** ボードの名前。前後に空白を持たず、1〜100 文字。文字数は UTF-16 の長さではなくコードポイントで数える。 */
export type BoardName = Brand<string, "BoardName">;

export const BoardName = createBrand<BoardName>((v) => {
  ensure(v === v.trim(), `ボードの名前の前後に空白がある: ${JSON.stringify(v)}`);
  const length = [...v].length;
  ensure(
    length >= 1 && length <= MAX_LENGTH,
    `ボードの名前が 1〜${MAX_LENGTH} 文字ではない: ${length} 文字`,
  );
});

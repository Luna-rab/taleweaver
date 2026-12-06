import { type Brand, createBrand } from "./utils/brand.js";
import { ensure } from "./utils/rule-violation.js";

export const CANVAS_NAME_MAX_LENGTH = 100;

/** キャンバスの名前。前後に空白を持たず、1〜100 文字。文字数は UTF-16 の長さではなくコードポイントで数える。 */
export type CanvasName = Brand<string, "CanvasName">;

export const CanvasName = createBrand<CanvasName>((v) => {
  ensure(v === v.trim(), `キャンバスの名前の前後に空白がある: ${JSON.stringify(v)}`);
  const length = [...v].length;
  ensure(
    length >= 1 && length <= CANVAS_NAME_MAX_LENGTH,
    `キャンバスの名前が 1〜${CANVAS_NAME_MAX_LENGTH} 文字ではない: ${length} 文字`,
  );
});

import { cn } from "cn";

/** テキストの見た目。描くときと打つときで、行の高さと折り返しをそろえる。 */
export const textBlock = (width: number | null) =>
  cn(
    "font-sans leading-snug",
    width === null ? "w-max whitespace-pre" : "whitespace-pre-wrap wrap-break-word",
  );

/** 文字の大きさと幅。どちらも数で選ぶので、Tailwind のクラスに書き切れず、style で渡す。 */
export const textSize = (fontSize: number, width: number | null) => ({
  fontSize,
  ...(width === null ? {} : { width }),
});

import { cn } from "cn";

/**
 * テキストの見た目。描くときと打つときで、書体・行の高さ・折り返しをそろえる。
 * 文字の外側に白い縁を付け、絵の色が強いカードの上でも読めるようにする。白い板の上では縁が見えないので、
 * カードの上にあるかは調べず、いつも付ける。text-stroke は輪郭の内と外に半分ずつ引くので、字を後から塗って内側を隠す。
 */
export const textBlock = (width: number | null) =>
  cn(
    "font-marker leading-snug [-webkit-text-stroke:0.28em_var(--background)] [paint-order:stroke_fill] [stroke-linejoin:round]",
    width === null ? "w-max whitespace-pre" : "whitespace-pre-wrap wrap-break-word",
  );

/** 文字の大きさと幅。どちらも数で選ぶので、Tailwind のクラスに書き切れず、style で渡す。 */
export const textSize = (fontSize: number, width: number | null) => ({
  fontSize,
  ...(width === null ? {} : { width }),
});

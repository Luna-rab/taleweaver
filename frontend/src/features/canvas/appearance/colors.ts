import type { FrameColor } from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { PresenceColor } from "@/features/canvas/domain/presence";

// domain の色の名前ごとの Tailwind のクラス。Tailwind はソースに書いたクラス名だけを CSS にするので、
// `text-${color}-500` のように組み立てず、色ごとに書き切る。

/**
 * 枠の色ごとのクラス。色は文字色（currentColor）で渡し、線・縞・メニューの色見本は
 * currentColor で描く。色ごとのクラスを 1 つで済ませるため。
 */
export const frameColors = {
  gray: "text-neutral-400",
  red: "text-red-500",
  orange: "text-orange-500",
  amber: "text-amber-400",
  green: "text-green-500",
  teal: "text-teal-500",
  sky: "text-sky-500",
  violet: "text-violet-500",
  pink: "text-pink-500",
} satisfies Record<FrameColor, string>;

/** 線とテキストの色ごとのクラス。色は文字色で渡し、線は currentColor で塗る。 */
export const inkColors = {
  black: "text-neutral-900",
  red: "text-red-600",
  orange: "text-orange-500",
  green: "text-green-600",
  blue: "text-blue-600",
  violet: "text-violet-600",
} satisfies Record<InkColor, string>;

/** 人の色ごとのクラス。 */
export const presenceColors = {
  red: { outline: "outline-red-500", fill: "fill-red-500", bg: "bg-red-500" },
  orange: { outline: "outline-orange-500", fill: "fill-orange-500", bg: "bg-orange-500" },
  amber: { outline: "outline-amber-500", fill: "fill-amber-500", bg: "bg-amber-500" },
  lime: { outline: "outline-lime-600", fill: "fill-lime-600", bg: "bg-lime-600" },
  emerald: { outline: "outline-emerald-500", fill: "fill-emerald-500", bg: "bg-emerald-500" },
  sky: { outline: "outline-sky-500", fill: "fill-sky-500", bg: "bg-sky-500" },
  violet: { outline: "outline-violet-500", fill: "fill-violet-500", bg: "bg-violet-500" },
  pink: { outline: "outline-pink-500", fill: "fill-pink-500", bg: "bg-pink-500" },
} satisfies Record<PresenceColor, { outline: string; fill: string; bg: string }>;

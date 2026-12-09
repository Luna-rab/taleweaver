import type { FrameColor } from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { PresenceColor } from "@/features/canvas/domain/presence";

// domain の色の名前ごとの Tailwind のクラス。Tailwind はソースに書いたクラス名だけを CSS にするので、
// `text-${color}-500` のように組み立てず、色ごとに書き切る。

/**
 * 枠の色ごとの、メニューに出す名前とクラス。色は文字色（currentColor）で渡し、線・縞・メニューの色見本は
 * currentColor で描く。色ごとのクラスを 1 つで済ませるため。
 */
export const frameColors = {
  gray: { label: "灰", frame: "text-neutral-400" },
  red: { label: "赤", frame: "text-red-500" },
  orange: { label: "オレンジ", frame: "text-orange-500" },
  amber: { label: "黄", frame: "text-amber-400" },
  green: { label: "緑", frame: "text-green-500" },
  teal: { label: "青緑", frame: "text-teal-500" },
  sky: { label: "水色", frame: "text-sky-500" },
  violet: { label: "紫", frame: "text-violet-500" },
  pink: { label: "ピンク", frame: "text-pink-500" },
} satisfies Record<FrameColor, { label: string; frame: string }>;

/** 線とテキストの色ごとの、ボタンに出す名前とクラス。色は文字色で渡し、線は currentColor で塗る。 */
export const inkColors = {
  black: { label: "黒", ink: "text-neutral-900" },
  red: { label: "赤", ink: "text-red-600" },
  orange: { label: "オレンジ", ink: "text-orange-500" },
  green: { label: "緑", ink: "text-green-600" },
  blue: { label: "青", ink: "text-blue-600" },
  violet: { label: "紫", ink: "text-violet-600" },
} satisfies Record<InkColor, { label: string; ink: string }>;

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

import type { FrameColor } from "@/features/canvas/domain/frame-color";

/**
 * 枠の色ごとの、メニューに出す名前と Tailwind のクラス。Tailwind はソースに書いたクラス名だけを CSS にするので、
 * `text-${color}-500` のように組み立てず、色ごとに書き切る。
 * 色は文字色（currentColor）で渡し、線・縞・メニューの色見本は currentColor で描く。色ごとのクラスを 1 つで済ませるため。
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

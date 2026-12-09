import type { InkColor } from "@/features/canvas/domain/ink";

/**
 * 線とテキストの色ごとの、ボタンに出す名前と Tailwind のクラス。Tailwind はソースに書いたクラス名だけを CSS に
 * するので、色ごとに書き切る。色は文字色で渡し、線は currentColor で塗る。
 */
export const inkColors = {
  black: { label: "黒", ink: "text-neutral-900" },
  red: { label: "赤", ink: "text-red-600" },
  orange: { label: "オレンジ", ink: "text-orange-500" },
  green: { label: "緑", ink: "text-green-600" },
  blue: { label: "青", ink: "text-blue-600" },
  violet: { label: "紫", ink: "text-violet-600" },
} satisfies Record<InkColor, { label: string; ink: string }>;

import type { PresenceColor } from "@/features/canvas/domain/presence";

/**
 * 人の色ごとの Tailwind のクラス。Tailwind はソースに書いたクラス名だけを CSS にするので、
 * `outline-${color}-500` のように組み立てず、色ごとに書き切る。
 */
export const presenceColorClasses = {
  red: { outline: "outline-red-500", fill: "fill-red-500", bg: "bg-red-500" },
  orange: { outline: "outline-orange-500", fill: "fill-orange-500", bg: "bg-orange-500" },
  amber: { outline: "outline-amber-500", fill: "fill-amber-500", bg: "bg-amber-500" },
  lime: { outline: "outline-lime-600", fill: "fill-lime-600", bg: "bg-lime-600" },
  emerald: { outline: "outline-emerald-500", fill: "fill-emerald-500", bg: "bg-emerald-500" },
  sky: { outline: "outline-sky-500", fill: "fill-sky-500", bg: "bg-sky-500" },
  violet: { outline: "outline-violet-500", fill: "fill-violet-500", bg: "bg-violet-500" },
  pink: { outline: "outline-pink-500", fill: "fill-pink-500", bg: "bg-pink-500" },
} satisfies Record<PresenceColor, { outline: string; fill: string; bg: string }>;

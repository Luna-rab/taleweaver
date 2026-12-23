import type { Element } from "@/domain/value-objects/element";

/**
 * 属性ごとの丸のクラス。カードの枠と、右上の属性の印に近い色にする。
 * EXALTED のカードの枠はもう 1 つの属性の色で描かれるので、固有の色がない。ほかと重ならない明るい金にする。
 */
export const elementColors = {
  NORM: "bg-neutral-400",
  FIRE: "bg-red-600",
  WATER: "bg-blue-500",
  WIND: "bg-green-500",
  ARCANE: "bg-indigo-400",
  ASTRA: "bg-blue-900",
  CRUX: "bg-fuchsia-500",
  EXALTED: "bg-amber-300",
  EXIA: "bg-red-900",
  LUXEM: "bg-yellow-200",
  NEOS: "bg-orange-500",
  TERA: "bg-teal-600",
  UMBRA: "bg-purple-700",
} satisfies Record<Element, string>;

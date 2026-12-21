import { type ReactNode, useRef } from "react";

import { type CardPlacement, CardPlacementContext } from "@/features/canvas/use-card-placement";

/**
 * 開いているキャンバスと、カードを足すパネルをつなぐ。両方を囲む位置に置く。
 * キャンバスを替えても外れないよう、キャンバスの外（key で作り直されない位置）に置く。
 */
export function CardPlacementProvider({ children }: { children: ReactNode }) {
  const placement = useRef<CardPlacement | null>(null);
  return <CardPlacementContext value={placement}>{children}</CardPlacementContext>;
}

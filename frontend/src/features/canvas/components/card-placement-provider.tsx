import { type ReactNode, useRef, useState } from "react";

import type { CardId } from "@/domain/value-objects/card-id";
import { CardPlacementContext } from "@/features/canvas/use-card-placement";

/**
 * 開いているキャンバスと、カードを足すパネルをつなぐ。両方を囲む位置に置く。
 * キャンバスを替えても外れないよう、キャンバスの外（key で作り直されない位置）に置く。
 */
export function CardPlacementProvider({ children }: { children: ReactNode }) {
  const placeRef = useRef<((id: CardId) => void) | null>(null);
  const [ready, setReady] = useState(false);
  return (
    <CardPlacementContext value={{ placeRef, ready, setReady }}>{children}</CardPlacementContext>
  );
}

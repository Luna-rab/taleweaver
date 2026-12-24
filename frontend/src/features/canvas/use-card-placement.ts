import { createContext, type RefObject, use, useEffect } from "react";

import type { CardPrint } from "@/domain/value-objects/card-print";
import type { Pointer } from "@/features/canvas/use-flow-point";

/** 開いているキャンバスが受け付ける、「カードを追加」のパネルからカードを置く操作。 */
export type CardPlacement = {
  /** 開いているパネルに隠れていない範囲の中央に置く。 */
  readonly place: (print: CardPrint) => void;
  /** キャンバスの拡大率。ドラッグしているカードを、キャンバスの上と同じ大きさで描くのに使う。 */
  readonly zoom: () => number;
  /** ドラッグしているカードが pointer の位置に来た。枠の上なら、離したときの枠の形を見せる。 */
  readonly dragOver: (print: CardPrint, pointer: Pointer) => void;
  /** pointer の位置で離した。キャンバスの上なら置く。 */
  readonly drop: (print: CardPrint, pointer: Pointer) => void;
  /** 置かずにやめた。 */
  readonly cancel: () => void;
};

/**
 * 「カードを追加」のパネルから、開いているキャンバスにカードを置くための登録先。
 * カードを置く処理は React Flow の中でしか作れないので、開いているキャンバスが操作を登録し、パネルがそれを呼ぶ。
 * 操作はキャンバスが描き直されるたびに替わり、state に入れると登録のたびにボード全体が描き直されるので、ref に入れる。
 */
export const CardPlacementContext = createContext<RefObject<CardPlacement | null> | null>(null);

/** 開いているキャンバスが登録した操作。キャンバスを開いていない（読み込み中・読めなかった）ときは null。 */
export function useCardPlacement(): RefObject<CardPlacement | null> {
  const placement = use(CardPlacementContext);
  if (placement === null) throw new Error("CardPlacementProvider の下で呼ぶ");
  return placement;
}

/** 開いているキャンバスが、カードを置く操作を登録する。キャンバスを閉じると外す。 */
export function useProvideCardPlacement(placement: CardPlacement) {
  const ref = useCardPlacement();
  useEffect(() => {
    ref.current = placement;
    return () => {
      ref.current = null;
    };
  });
}

/** 開いているキャンバスにカードを置く関数。キャンバスを開いていないときは何もしない。 */
export function usePlaceCard(): CardPlacement["place"] {
  const ref = useCardPlacement();
  return (print) => ref.current?.place(print);
}

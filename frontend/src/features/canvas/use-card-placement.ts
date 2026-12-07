import { createContext, type RefObject, use, useEffect } from "react";

import type { CardId } from "@/domain/value-objects/card-id";

type PlaceCard = (id: CardId) => void;

/**
 * キャンバスの外（右のパネル）から、開いているキャンバスにカードを置くための登録先。
 * カードを置く処理は React Flow の中でしか作れないので、開いているキャンバスが関数を登録し、パネルがそれを呼ぶ。
 * 関数はキャンバスが描き直されるたびに替わり、state に入れると登録のたびにボード全体が描き直されるので、ref に入れる。
 */
export const CardPlacementContext = createContext<RefObject<PlaceCard | null> | null>(null);

function useCardPlacement(): RefObject<PlaceCard | null> {
  const placeRef = use(CardPlacementContext);
  if (placeRef === null) throw new Error("CardPlacementProvider の下で呼ぶ");
  return placeRef;
}

/** 開いているキャンバスが、カードを置く関数を登録する。キャンバスを閉じると外す。 */
export function useProvideCardPlacement(place: PlaceCard) {
  const placeRef = useCardPlacement();
  useEffect(() => {
    placeRef.current = place;
    return () => {
      placeRef.current = null;
    };
  });
}

/** 開いているキャンバスにカードを置く関数。キャンバスを開いていない（読み込み中・読めなかった）ときは何もしない。 */
export function usePlaceCard(): PlaceCard {
  const placeRef = useCardPlacement();
  return (id) => placeRef.current?.(id);
}

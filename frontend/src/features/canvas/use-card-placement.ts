import { createContext, type RefObject, use, useEffect } from "react";

import type { CardId } from "@/domain/value-objects/card-id";

type PlaceCard = (id: CardId) => void;

/**
 * キャンバスの外（右のパネル）から、開いているキャンバスにカードを置くための登録先。
 * カードを置く処理は React Flow の中でしか作れないので、開いているキャンバスが関数を登録し、パネルがそれを呼ぶ。
 * 関数はキャンバスが描き直されるたびに替わるので ref に入れ、置けるかどうか（ready）だけを state にして描き直させる。
 */
export type CardPlacement = {
  readonly placeRef: RefObject<PlaceCard | null>;
  readonly ready: boolean;
  readonly setReady: (ready: boolean) => void;
};

export const CardPlacementContext = createContext<CardPlacement | null>(null);

function useCardPlacement(): CardPlacement {
  const placement = use(CardPlacementContext);
  if (placement === null) throw new Error("CardPlacementProvider の下で呼ぶ");
  return placement;
}

/** 開いているキャンバスが、カードを置く関数を登録する。キャンバスを閉じると外す。 */
export function useProvideCardPlacement(place: PlaceCard) {
  const { placeRef, setReady } = useCardPlacement();
  useEffect(() => {
    placeRef.current = place;
  });
  useEffect(() => {
    setReady(true);
    return () => {
      placeRef.current = null;
      setReady(false);
    };
  }, [placeRef, setReady]);
}

/** 開いているキャンバスにカードを置く関数。キャンバスを開いていない（読み込み中・読めなかった）ときは null。 */
export function usePlaceCard(): PlaceCard | null {
  const { placeRef, ready } = useCardPlacement();
  return ready ? (id) => placeRef.current?.(id) : null;
}

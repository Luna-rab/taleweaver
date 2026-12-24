import { useState } from "react";

import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";

/** 詳細を見るカードと、最初に見せる面。 */
export type ViewedCard = CardPrint & { readonly side: CardSide };

/**
 * カードの詳細のパネルが見せているカードと、そこまでに関連カードをたどった道筋。
 * キャンバスの上のどのカードかは持たない。開いた後にカードを消したり裏返したりしても、見ている中身を変えないため。
 */
export function useCardDetails() {
  // 後ろの要素ほど後に開いたもの。空なら閉じている
  const [trail, setTrail] = useState<readonly ViewedCard[]>([]);
  return {
    trail,
    /** たどった道筋を捨てて開く。 */
    open: (card: ViewedCard) => setTrail([card]),
    /** 今のカードに戻れるようにして、関連カードを開く。 */
    follow: (print: CardPrint) => setTrail((now) => [...now, { ...print, side: "front" }]),
    back: () => setTrail((now) => now.slice(0, -1)),
    close: () => setTrail([]),
  };
}

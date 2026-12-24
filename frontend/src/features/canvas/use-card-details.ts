import type { CardPrint } from "@/domain/value-objects/card-print";
import { otherSide } from "@/domain/value-objects/card-side";
import { loadViewedCards, saveViewedCards } from "@/features/canvas/adapters/panel-storage";
import type { ViewedCard } from "@/features/canvas/domain/viewed-card";
import { useSavedUnlessMobile } from "@/features/canvas/use-panel";

/**
 * カードの詳細のパネルが見せているカードと、そこまでに関連カードをたどった道筋。読み直しても、同じカードを開いておく。
 * キャンバスの上のどのカードかは持たない。開いた後にカードを消したり裏返したりしても、見ている中身を変えないため。
 */
export function useCardDetails() {
  // 後ろの要素ほど後に開いたもの。空なら閉じている
  const [trail, setTrail] = useSavedUnlessMobile<readonly ViewedCard[]>(
    [],
    () => loadViewedCards() ?? [],
    saveViewedCards,
  );
  return {
    trail,
    /** たどった道筋を捨てて開く。 */
    open: (card: ViewedCard) => setTrail([card]),
    /** 今のカードに戻れるようにして、関連カードを開く。 */
    follow: (print: CardPrint) => setTrail([...trail, { ...print, side: "front" }]),
    /** 見ているカードを裏返す。 */
    flip: () =>
      setTrail(
        trail.map((card, i) =>
          i === trail.length - 1 ? { ...card, side: otherSide(card.side) } : card,
        ),
      ),
    back: () => setTrail(trail.slice(0, -1)),
    close: () => setTrail([]),
  };
}

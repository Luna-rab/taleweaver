import type { CardPrint } from "@/domain/value-objects/card-print";
import {
  loadViewedCards,
  saveViewedCards,
  type ViewedCard,
} from "@/features/canvas/adapters/panel-storage";
import { useSaved } from "@/features/canvas/use-panel";
import { useIsMobile } from "@/hooks/use-mobile";

export type { ViewedCard };

/**
 * カードの詳細のパネルが見せているカードと、そこまでに関連カードをたどった道筋。読み直しても、同じカードを開いておく。
 * 狭い画面では、覚えた値によらず閉じて始める（useSavedPanelOpen と同じ）。
 * キャンバスの上のどのカードかは持たない。開いた後にカードを消したり裏返したりしても、見ている中身を変えないため。
 */
export function useCardDetails() {
  const isMobile = useIsMobile();
  // 後ろの要素ほど後に開いたもの。空なら閉じている
  const [trail, setTrail] = useSaved<readonly ViewedCard[]>(
    () => (isMobile ? [] : (loadViewedCards() ?? [])),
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
          i === trail.length - 1
            ? { ...card, side: card.side === "front" ? "back" : "front" }
            : card,
        ),
      ),
    back: () => setTrail(trail.slice(0, -1)),
    close: () => setTrail([]),
  };
}

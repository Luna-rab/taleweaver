import { RefreshCwIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { CardId } from "@/domain/value-objects/card-id";
import { CardButton } from "@/features/canvas/components/card-button";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import { useCardControlScale } from "@/features/canvas/use-card-control-scale";
import { useIsLocked } from "@/features/canvas/use-locked";
import { useCard } from "@/features/catalog/use-card";

/**
 * カードを裏返すボタン。カードのノードの中に置く。片面のカードには何も出さない。
 * ボタンの中身を分けるのは、拡大縮小のたびに片面のカードの分まで描き直さないため。
 */
export function FlipButton({ id, cardId }: { id: CanvasObjectId; cardId: CardId }) {
  const card = useCard(cardId);
  return card === null || card.back === null ? null : <TwoSidedFlipButton id={id} />;
}

/**
 * 枚数の札（CountBadge）と同じ見た目にし、右下の角からはみ出させる。右下に印刷されたライフの数字を隠さないよう、
 * 札よりも大きく外へ出す。
 */
function TwoSidedFlipButton({ id }: { id: CanvasObjectId }) {
  const { t } = useTranslation();
  const { flipCard } = useCanvasEdit();
  const scale = useCardControlScale();
  // ロック中のノードはマウスを素通りさせるが、キーボードでは押せるので、ボタンも無効にする
  const locked = useIsLocked(id);
  return (
    <CardButton
      size="icon-xs"
      aria-label={t("canvas.flipCard")}
      disabled={locked}
      // 縮小したときは左上へ大きくする。右に広げると、枠の中で右隣のカードの下に隠れるため
      // ほかの人がカードをドラッグするたびに薄くならないよう、無効の間も濃さを変えない
      className="absolute -right-2.5 -bottom-4 origin-bottom-right rounded-full border-background/60 bg-primary text-primary-foreground transition-[background-color] hover:bg-primary-hover active:bg-primary-active disabled:opacity-100"
      style={{ scale }}
      onClick={() => flipCard(id)}
    >
      <RefreshCwIcon className="size-4" />
    </CardButton>
  );
}

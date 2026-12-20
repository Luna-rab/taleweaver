import { useViewportStore, ViewportPortal } from "@xyflow/react";
import { cn } from "cn";
import { MinusIcon, PlusIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Card } from "@/features/canvas/domain/canvas/canvas";
import { CARD_WIDTH } from "@/features/canvas/domain/layout";

/**
 * カードの枚数の札。カードと同じ大きさの要素の中に置く。通知のバッジのように右上の角からはみ出させ、高さの真ん中を
 * カードの上端にそろえる。右上に印刷された属性のアイコンを隠しきらないため。
 */
export function CountBadge({
  count,
  before,
  after,
  className,
}: {
  count: number;
  /** 数字の左に置くもの。 */
  before?: ReactNode;
  /** 数字の右に置くもの。 */
  after?: ReactNode;
  className?: string;
}) {
  // 縮小しても、画面で高さ 24px より小さくしない
  const scale = useViewportStore(({ transform: [, , zoom] }) => Math.max(1, 1 / zoom));
  return (
    <Badge
      className={cn(
        // 縁の黒いカードの上でも形が分かるよう、明るい線で囲む。
        // Badge の transition-all を外す。残すと、画面を縮小したときに大きさが遅れて変わる
        "absolute -top-3 -right-2.5 h-6 gap-0 border-white/60 bg-neutral-900 p-0 text-sm font-semibold text-white tabular-nums transition-none",
        className,
      )}
      style={{ scale }}
    >
      {before}
      <span className="px-1.75">×{count}</span>
      {after}
    </Badge>
  );
}

/**
 * 選んでいるカードの枚数の札を左右に開き、枚数を減らす・増やすボタンを出す。ReactFlow の子に置く。
 * ノードの中で開くと、はみ出したボタンが隣のカードに隠れるので、ノードより上の層に、ノードの札を覆って描く。
 */
export function OpenCountBadges({
  cards,
  selected,
  onChangeCount,
}: {
  cards: readonly Card[];
  /** 札を開くカード。 */
  selected: ReadonlySet<CanvasObjectId>;
  onChangeCount: (card: Card, by: 1 | -1) => void;
}) {
  // 札を置いておくカード。選択を外しても、閉じる動きが終わるまで残す。全部のカードの分を置くと、縮小とドロップが重くなる。
  // 動きを減らす設定では transitionend が届かず残り続けるが、見えず、選んだことのあるカードの分だけなので受け入れる
  const [shown, setShown] = useState<ReadonlySet<CanvasObjectId>>(new Set());
  const opening = cards.filter((c) => selected.has(c.id) && !shown.has(c.id));
  if (opening.length > 0) setShown(new Set([...shown, ...opening.map((c) => c.id)]));
  const close = (id: CanvasObjectId) =>
    setShown((prev) => new Set([...prev].filter((other) => other !== id)));

  return (
    <ViewportPortal>
      {cards.map((card) => {
        if (!shown.has(card.id)) return null;
        const open = selected.has(card.id);
        return (
          <div
            key={card.id}
            className="absolute"
            onTransitionEnd={(event) => {
              if (event.propertyName === "visibility" && !open) close(card.id);
            }}
            style={{
              width: CARD_WIDTH,
              transform: `translate(${card.position.x}px, ${card.position.y}px)`,
            }}
          >
            <CountBadge
              count={card.count}
              className={cn(
                // visibility は、閉じる動きが終わってから hidden になる
                "nopan transition-[margin,visibility] duration-150 ease-out motion-reduce:transition-none",
                // 右のボタンの幅（w-6）だけ右端を外へ動かし、数字の位置を変えない
                open ? "pointer-events-auto -mr-6 starting:mr-0" : "invisible",
              )}
              before={
                // 減らせないときも隠さずに無効にする。隠すと＋だけになり、何ができるのか分かりにくい
                <CountButton
                  label="1 枚減らす"
                  open={open}
                  disabled={card.count === 1}
                  onClick={() => onChangeCount(card, -1)}
                >
                  <MinusIcon />
                </CountButton>
              }
              after={
                <CountButton label="1 枚増やす" open={open} onClick={() => onChangeCount(card, 1)}>
                  <PlusIcon />
                </CountButton>
              }
            />
          </div>
        );
      })}
    </ViewportPortal>
  );
}

function CountButton({
  label,
  open,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  open: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={label}
      disabled={disabled}
      className={cn(
        "h-full overflow-hidden rounded-full border-0 text-white transition-[width,background-color] duration-150 ease-out hover:bg-white/20 hover:text-white focus-visible:bg-white/20 focus-visible:ring-0 active:bg-white/35 disabled:opacity-35 motion-reduce:transition-none [&_svg]:stroke-3",
        open ? "w-6 starting:w-0" : "w-0",
      )}
      // 押してもフォーカスを取らない。残ると、後で Space か Enter を押したときに、もう一度押したことになる
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

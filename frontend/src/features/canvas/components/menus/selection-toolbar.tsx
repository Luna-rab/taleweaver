import {
  NodeToolbar,
  Position,
  useInternalNodes,
  useReactFlow,
  useViewport,
  useViewportStore,
} from "@xyflow/react";
import { cn } from "cn";
import { CopyIcon, InfoIcon, Trash2Icon } from "lucide-react";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import { SCREEN_POPUP } from "@/components/screen-control";
import { Button } from "@/components/ui/button";
import type { CanvasObject, PlacedCard } from "@/features/canvas/domain/canvas/canvas";
import { useCardControlScale } from "@/features/canvas/use-card-control-scale";

/** メニューの高さ。ボタン（h-10）と上下の余白（p-1）。 */
const TOOLBAR_HEIGHT = 48;

/** メニューと画面の端の間に空ける幅。 */
const EDGE_GAP = 8;

/** 画面の下の端から、段を開いたペンのトレイ（drawing-toolbar.tsx。下から 96px まで）の上までに、すき間を足したもの。 */
const TRAY_CLEARANCE = 104;

/** 枠の札（FrameLabel）が、枠の上の線からはみ出す高さに、すき間を足したもの。札の大きさは拡大しても変わらない。 */
const FRAME_OFFSET = 44;

/**
 * 指で使う端末で、選んでいるもののすぐ上に浮かせるメニュー。右クリックもショートカットも使えないので置く。
 * 上に入らなければ下に出す。横に持ったスマホのように下にも入らなければ、選んだものに重ねてペンのトレイの上に出す。
 * ReactFlow の子に置く。
 */
export function SelectionToolbar({
  selected,
  onOpenCard,
  onDuplicate,
  onRemove,
}: {
  selected: readonly CanvasObject[];
  onOpenCard: (card: PlacedCard) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const { getNodesBounds } = useReactFlow();
  const { x, y, zoom } = useViewport();
  const paneWidth = useViewportStore(({ width }) => width);
  const paneHeight = useViewportStore(({ height }) => height);
  const controlScale = useCardControlScale();
  const ids = selected.map((o) => o.id);
  // id のまま getNodesBounds に渡すと、React Flow の中の位置が後から変わっても計算し直されない
  const bounds = getNodesBounds(useInternalNodes(ids));
  // カードの角からはみ出す枚数の札（CountBadge）と裏返すボタン（FlipButton の -bottom-4）に重ねない
  const offset = selected.some((o) => o.kind === "frame")
    ? FRAME_OFFSET
    : 8 + 16 * controlScale * zoom;
  const above = bounds.y * zoom + y >= offset + TOOLBAR_HEIGHT + EDGE_GAP;
  const bottomIfBelow = (bounds.y + bounds.height) * zoom + y + offset + TOOLBAR_HEIGHT;
  // 下に出すメニューを、トレイの上に収まるまで上へ戻す量
  const shiftY = above ? 0 : Math.min(0, paneHeight - TRAY_CLEARANCE - bottomIfBelow);
  // 選んだものの左右の真ん中。NodeToolbar はここにメニューの真ん中をそろえる
  const center = (bounds.x + bounds.width / 2) * zoom + x;
  const [first] = selected;
  return (
    <NodeToolbar
      nodeId={ids}
      isVisible
      position={above ? Position.Top : Position.Bottom}
      offset={offset}
      // 画面の左右の端とトレイの上に収まるよう、はみ出す分だけ戻す。50% はメニューの幅の半分。
      // NodeToolbar は位置を transform で決めるので、別に掛かる translate を使う
      style={{
        translate: `clamp(${EDGE_GAP - center}px + 50%, 0px, ${paneWidth - EDGE_GAP - center}px - 50%) ${shiftY}px`,
      }}
      role="toolbar"
      aria-label={t("canvas.selectionToolbar")}
      className={cn(SCREEN_POPUP, "flex p-1")}
    >
      {selected.length === 1 && first.kind === "card" && (
        <ToolbarButton onClick={() => onOpenCard(first)}>
          <InfoIcon />
          {t("canvas.cardDetails")}
        </ToolbarButton>
      )}
      <ToolbarButton onClick={onDuplicate}>
        <CopyIcon />
        {t("canvas.duplicate")}
      </ToolbarButton>
      <ToolbarButton
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onRemove}
      >
        <Trash2Icon />
        {t("common.delete")}
      </ToolbarButton>
    </NodeToolbar>
  );
}

/** 指で押しやすいよう、右クリックのメニューの項目より高くする。 */
function ToolbarButton({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button variant="ghost" className={cn("h-10 rounded-xl px-3", className)} {...props} />;
}

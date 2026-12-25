import { cn } from "cn";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { CardButton } from "@/features/canvas/components/card-button";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import { useCardControlScale } from "@/features/canvas/use-card-control-scale";

/**
 * カードの枚数の札。カードのノードの中に置く。通知のバッジのように右上の角からはみ出させ、高さの真ん中をカードの上端に
 * そろえる。右上に印刷された属性のアイコンを隠しきらないため。
 * open なら左に開き、枚数を減らす・増やすボタンを出す。縮小したときも左にだけ大きくする。
 * 右に広げると、枠の中で右隣のカードの下に隠れるため。
 */
export function CountBadge({
  id,
  count,
  open,
}: {
  id: CanvasObjectId;
  count: number;
  open: boolean;
}) {
  const { t } = useTranslation();
  const { changeCount } = useCanvasEdit();
  const scale = useCardControlScale();
  return (
    <Badge
      // 縁の黒いカードの上でも形が分かるよう、明るい線で囲む。
      // Badge の transition-all を外す。残すと、画面を縮小したときに大きさが遅れて変わる
      className="absolute -top-3 -right-2.5 h-6 origin-right gap-0 border-background/35 bg-primary p-0 text-sm font-semibold text-primary-foreground tabular-nums transition-none"
      style={{ scale }}
      // 1 枚まで続けて減らすと、無効になったボタンをマウスが素通りして札に届く。カードの詳細を開かない
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {/* 減らせないときも隠さずに無効にする。隠すと＋だけになり、何ができるのか分かりにくい */}
      <CountButton
        label={t("canvas.removeCard")}
        open={open}
        disabled={count === 1}
        onClick={() => changeCount(id, -1)}
      >
        <MinusIcon />
      </CountButton>
      <span className="px-1.75">×{count}</span>
      <CountButton label={t("canvas.addCard")} open={open} onClick={() => changeCount(id, 1)}>
        <PlusIcon />
      </CountButton>
    </Badge>
  );
}

function CountButton({
  label,
  open,
  disabled,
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
    <CardButton
      size="icon-xs"
      variant="ghost"
      aria-label={label}
      disabled={disabled}
      className={cn(
        "h-full overflow-hidden rounded-full border-0 transition-[width,visibility,background-color] duration-150 ease-out hover:bg-primary-foreground/20 hover:text-primary-foreground focus-visible:bg-primary-foreground/20 focus-visible:ring-0 active:bg-primary-foreground/35 disabled:opacity-35 motion-reduce:transition-none [&_svg]:stroke-3",
        !open && "invisible w-0",
      )}
      onClick={onClick}
    >
      {children}
    </CardButton>
  );
}

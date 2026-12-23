import { ArrowDownNarrowWideIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Slider, SliderLabel } from "@/components/ui/slider";
import { Toggle } from "@/components/ui/toggle";
import { frameColors } from "@/features/canvas/appearance/colors";
import { ColorSwatches } from "@/features/canvas/components/color-swatches";
import { ToolDivider } from "@/features/canvas/components/tool-divider";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { FRAME_COLORS } from "@/features/canvas/domain/frame-settings";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";

/**
 * 付箋の ▼ で開くパネルの中身。Popover の中に置く。
 * 端に来るボタンとスライダーの px-1.5 は、中の絵や文字の端を色の丸の端にそろえるための幅。
 */
export function FramePanel({ frame, onRename }: { frame: Frame; onRename: () => void }) {
  const { t } = useTranslation();
  const { recolorFrame, setFrameColumns, sortFrame, remove } = useCanvasEdit();
  return (
    <>
      <ColorSwatches
        colors={FRAME_COLORS}
        classes={frameColors}
        value={frame.color}
        onChange={(color) => recolorFrame(frame, color)}
      />
      <div className="flex items-center">
        <Toggle
          size="sm"
          // 押した見た目は、ペンのトレイで持っている道具と同じ
          className="cursor-pointer px-1.5 hover:bg-black/6 aria-pressed:bg-neutral-900 aria-pressed:text-white"
          pressed={frame.sort === "auto"}
          onPressedChange={(pressed) => sortFrame(frame, pressed ? "auto" : "custom")}
        >
          <ArrowDownNarrowWideIcon />
          {t("frame.autoSort")}
        </Toggle>
        <ToolDivider />
        <ColumnsSlider
          columns={frame.columns}
          onCommit={(columns) => setFrameColumns(frame, columns)}
        />
      </div>
      <Separator className="bg-black/10" />
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" className="px-1.5" onClick={onRename}>
          <PencilIcon />
          {t("common.rename")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="px-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => remove([frame])}
        >
          <Trash2Icon />
          {t("frame.delete")}
        </Button>
      </div>
    </>
  );
}

/** つまみが 1 つのスライダーの値。Base UI は、つまみの数によらず配列か数で渡してくる。 */
const thumb = (value: number | readonly number[]) => (typeof value === "number" ? value : value[0]);

/** スライダーの右の端。ここまで動かすと、横の枚数を決めずに 1 行に並べる。 */
const UNLIMITED = 21;

/**
 * 横の枚数を選ぶスライダー。動かしている間は数だけを変え、離したときに書く。
 * 動かすたびに書くと、元に戻す履歴が 1 目盛りずつ積まれるため。
 */
function ColumnsSlider({
  columns,
  onCommit,
}: {
  columns: number | null;
  onCommit: (columns: number | null) => void;
}) {
  const { t } = useTranslation();
  // ドラッグしている間だけ、つまみの位置を持つ。それ以外は枠の値を出し、ほかの人が変えた数もすぐ出す
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? (columns === null ? UNLIMITED : Math.min(columns, UNLIMITED - 1));
  return (
    <Slider
      // つまみの通る線は、白い地でも端が見えるよう shadcn の既定より濃くする
      className="flex h-7 flex-1 items-center gap-2.5 px-1.5 text-[0.8rem] font-medium **:data-[slot=slider-track]:bg-black/10"
      min={1}
      max={UNLIMITED}
      value={[shown]}
      onValueChange={(value) => setDragging(thumb(value))}
      onValueCommitted={(value) => {
        const committed = thumb(value);
        setDragging(null);
        onCommit(committed === UNLIMITED ? null : committed);
      }}
    >
      <SliderLabel className="shrink-0">{t("frame.columns")}</SliderLabel>
      <span className="order-last w-5 shrink-0 text-right tabular-nums">
        {shown === UNLIMITED ? "∞" : shown}
      </span>
    </Slider>
  );
}

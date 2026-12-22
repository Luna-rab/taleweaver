import { PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Slider, SliderLabel } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { frameColors } from "@/features/canvas/appearance/colors";
import { ColorSwatches } from "@/features/canvas/components/color-swatches";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { FRAME_COLORS, FRAME_SORTS } from "@/features/canvas/domain/frame-settings";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";

/** 付箋の ▼ で開く、枠の色・並び順・列数・名前の変更・削除のパネルの中身。Popover の中に置く。 */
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
      <div className="flex items-center gap-2 px-1.5">
        <span className={ROW_LABEL}>{t("frame.sort")}</span>
        <ToggleGroup
          aria-label={t("frame.sort")}
          size="sm"
          spacing={1}
          value={[frame.sort]}
          // 選んでいるものをもう一度押すと空で届く。どれも選ばない状態はないので、何もしない
          onValueChange={([sort]) => {
            const chosen = FRAME_SORTS.find((s) => s === sort);
            if (chosen !== undefined) sortFrame(frame, chosen);
          }}
        >
          {FRAME_SORTS.map((sort) => (
            <ToggleGroupItem key={sort} value={sort} className="aria-pressed:bg-black/8">
              {t(`frame.sortBy.${sort}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <ColumnsSlider
        columns={frame.columns}
        onCommit={(columns) => setFrameColumns(frame, columns)}
      />
      <Separator className="bg-black/10" />
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" onClick={onRename}>
          <PencilIcon />
          {t("common.rename")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => remove([frame])}
        >
          <Trash2Icon />
          {t("frame.delete")}
        </Button>
      </div>
    </>
  );
}

/** 並び順と列数の見出し。幅をそろえ、右に並ぶ欄の左端を合わせる。 */
const ROW_LABEL = "w-14 shrink-0 text-xs text-neutral-600";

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
      className="flex h-7 items-center gap-2 px-1.5"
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
      <SliderLabel className={ROW_LABEL}>{t("frame.columns")}</SliderLabel>
      <span className="order-last w-6 shrink-0 text-right text-sm tabular-nums">
        {shown === UNLIMITED ? "∞" : shown}
      </span>
    </Slider>
  );
}

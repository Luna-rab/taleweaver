import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";
import {
  ArrowDownAZIcon,
  ChevronDownIcon,
  Columns3Icon,
  PaletteIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider, SliderLabel } from "@/components/ui/slider";
import { WHITE_GLASS_MENU } from "@/features/canvas/components/white-glass";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { FRAME_COLORS, type FrameColor } from "@/features/canvas/domain/frame-color";
import { FRAME_SORTS, type FrameSort } from "@/features/canvas/domain/frame-sort";
import { frameColors } from "@/features/canvas/frame-colors";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 枠。中のカードと束は枠の子のノードとして上に描くので、枠そのものは中のものの後ろの台になる。
 * 名前は上の線にかぶせて出す（fieldset の legend にし、名前のところだけ線を切る）。
 * 選んだり動かしたりできるのは、上の線とその上下（高さ FRAME_HEADER の帯）と名前のところだけ。
 * 中の空いたところへのマウスの操作は、ノードごと素通りさせ（use-object-flow-nodes）、囲んで選んだり
 * 右クリックしたりできるようにする。
 */
export function FrameNode({ data, selected, draggable }: NodeProps<ObjectFlowNode<Frame>>) {
  const { renameFrame, recolorFrame, setFrameColumns, sortFrame, remove } = useCanvasEdit();
  const [editing, setEditing] = useState(false); // ほかの人がドラッグしている枠は、帯も名前のところも押せないようにする
  const grab = draggable && "pointer-events-auto cursor-grab";
  return (
    <div className="relative size-full" onDoubleClick={() => setEditing(true)}>
      {/* つかむところ。fieldset の中に置くと、線より下からしか置けないので、外に重ねる */}
      <div className={cn("absolute inset-x-0 top-0 h-8", grab)} />
      <fieldset
        className={cn(
          // relative にして、つかむところより上に描く。名前のところと ▼ を押せるようにするため
          "relative size-full min-w-0 rounded-xl border-4 border-current bg-current/5",
          "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,currentColor_18%,transparent)_0_8px,transparent_8px_20px)]",
          frameColors[data.color].frame,
          selected && "outline-2 outline-offset-4 outline-selection",
        )}
      >
        <legend
          className={cn(
            "ml-3 flex h-8 max-w-[calc(100%-1.5rem)] items-center gap-2 px-2 text-foreground",
            grab,
          )}
        >
          {editing ? (
            <input
              aria-label="枠の名前"
              // 打っている間に枠ごとドラッグしないよう、React Flow のドラッグを止める
              className="nodrag min-w-0 rounded border bg-background px-1.5 py-0.5 text-sm"
              defaultValue={data.name}
              ref={(input) => input?.select()}
              onBlur={(event) => {
                if (event.currentTarget.value !== data.name)
                  renameFrame(data, event.currentTarget.value);
                setEditing(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") event.currentTarget.value = data.name;
                if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
              }}
            />
          ) : (
            <span className="min-w-0 truncate text-base font-semibold">{data.name}</span>
          )}
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {data.cardCount} 枚
          </span>
          {draggable && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="枠のメニュー"
                className="nodrag flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronDownIcon className="size-4" />
              </DropdownMenuTrigger>
              {/* 名前を打っている間は、閉じた後に ▼ へフォーカスを戻さない。欄からフォーカスが外れ、すぐ閉じてしまうため */}
              {/* shadcn は幅を ▼ に合わせ、最小の幅で項目の名前が折り返すので、中身に合わせる */}
              <DropdownMenuContent
                align="start"
                finalFocus={!editing}
                className={cn(WHITE_GLASS_MENU, "w-auto")}
              >
                <DropdownMenuItem onClick={() => setEditing(true)}>
                  <PencilIcon />
                  名前を変える
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <PaletteIcon />色
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className={WHITE_GLASS_MENU}>
                    <DropdownMenuRadioGroup
                      value={data.color}
                      onValueChange={(color: FrameColor) => recolorFrame(data, color)}
                    >
                      {FRAME_COLORS.map((color) => (
                        <DropdownMenuRadioItem key={color} value={color} closeOnClick>
                          <span
                            className={cn(
                              "size-3 rounded-full bg-current",
                              frameColors[color].frame,
                            )}
                          />
                          {frameColors[color].label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <ArrowDownAZIcon />
                    並び順
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className={WHITE_GLASS_MENU}>
                    <DropdownMenuRadioGroup
                      value={data.sort}
                      onValueChange={(sort: FrameSort) => sortFrame(data, sort)}
                    >
                      {FRAME_SORTS.map((sort) => (
                        <DropdownMenuRadioItem key={sort} value={sort} closeOnClick>
                          {sortLabels[sort]}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <ColumnsSlider
                  columns={data.columns}
                  onCommit={(columns) => setFrameColumns(data, columns)}
                />
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => remove([data])}>
                  <Trash2Icon />
                  枠を消す
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </legend>
      </fieldset>
    </div>
  );
}

const sortLabels = { custom: "カスタム順", name: "名前順" } satisfies Record<FrameSort, string>;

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
  // ドラッグしている間だけ、つまみの位置を持つ。それ以外は枠の値を出し、ほかの人が変えた数もすぐ出す
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? (columns === null ? UNLIMITED : Math.min(columns, UNLIMITED - 1));
  return (
    <Slider
      className="nodrag flex flex-col gap-2 px-1.5 py-1.5"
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
      <div className="flex items-center justify-between text-sm">
        <SliderLabel className="flex items-center gap-1.5">
          <Columns3Icon className="size-4 text-muted-foreground" />
          横の枚数
        </SliderLabel>
        <span className="tabular-nums">{shown === UNLIMITED ? "∞" : shown}</span>
      </div>
    </Slider>
  );
}

import { NodeToolbar, Position } from "@xyflow/react";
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
import { WHITE_GLASS, WHITE_GLASS_MENU } from "@/features/canvas/components/white-glass";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { FRAME_COLORS, type FrameColor } from "@/features/canvas/domain/frame-color";
import { FRAME_SORTS, type FrameSort } from "@/features/canvas/domain/frame-sort";
import { frameColors } from "@/features/canvas/frame-colors";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";

/**
 * 枠の名前・枚数・▼ のメニューを、枠の左上の線に載せる札。ReactFlow の子に置く。
 * 画面の拡大と縮小によらず文字の大きさを変えないよう、ノードの中ではなく NodeToolbar に描く。
 * そのため札を掴んでも枠は動かない（React Flow はノードの中でしかドラッグを始めない）。枠を動かすのは上の線の帯から。
 * 縮小すると札が枠より大きくなり、隣にかかることがあるが、受け入れる。
 */
export function FrameLabels({
  frames,
  locked,
  renaming,
  onRenaming,
  onSelect,
}: {
  frames: readonly Frame[];
  /** ほかの人がドラッグしているもの。その枠の札は押せないようにし、▼ も出さない。 */
  locked: ReadonlySet<CanvasObjectId>;
  /** 名前を打っている枠。 */
  renaming: CanvasObjectId | null;
  onRenaming: (id: CanvasObjectId | null) => void;
  /** 札を押したとき。Shift なら選んでいるものに足すか外す。 */
  onSelect: (frame: Frame, shift: boolean) => void;
}) {
  return frames.map((frame) => (
    <NodeToolbar
      key={frame.id}
      nodeId={frame.id}
      isVisible
      position={Position.Top}
      align="start"
      // 札の高さ（36px）の半分だけ下げ、上の線の真ん中に載せる
      offset={-18}
      // NodeToolbar は style の z-index にノードの描く順＋1 を書く。ノードをまとめた層（z-index 2）と比べられ、
      // 枠はいちばん下に描くので隠れる。決まった値で上書きする。ml は札を枠の角の丸みから離す
      className="z-3! ml-3"
    >
      <FrameLabel
        frame={frame}
        operable={!locked.has(frame.id)}
        renaming={renaming === frame.id}
        onRenaming={(on) => onRenaming(on ? frame.id : null)}
        onSelect={(shift) => onSelect(frame, shift)}
      />
    </NodeToolbar>
  ));
}

function FrameLabel({
  frame,
  operable,
  renaming,
  onRenaming,
  onSelect,
}: {
  frame: Frame;
  operable: boolean;
  renaming: boolean;
  onRenaming: (on: boolean) => void;
  onSelect: (shift: boolean) => void;
}) {
  const { renameFrame, recolorFrame, setFrameColumns, sortFrame, remove } = useCanvasEdit();
  return (
    <div
      className={cn(
        WHITE_GLASS,
        // nopan: 札の上で押したまま動かしても、画面を動かしたり囲んで選んだりしない
        "nopan flex h-9 max-w-80 items-center gap-2 rounded-full pr-1.5 pl-4 text-neutral-900",
        operable ? "cursor-pointer" : "pointer-events-none",
      )}
      onClick={(event) => onSelect(event.shiftKey)}
      onDoubleClick={() => onRenaming(true)}
    >
      {renaming ? (
        <input
          aria-label="フレームの名前"
          className="min-w-0 rounded-md bg-white/80 px-1.5 py-0.5 text-base font-semibold outline-none"
          defaultValue={frame.name}
          ref={(input) => input?.select()}
          onBlur={(event) => {
            if (event.currentTarget.value !== frame.name)
              renameFrame(frame, event.currentTarget.value);
            onRenaming(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = frame.name;
            if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
          }}
        />
      ) : (
        <span className="min-w-0 truncate text-base font-semibold">{frame.name}</span>
      )}
      <span className="shrink-0 text-xs text-neutral-600 tabular-nums">{frame.cardCount} 枚</span>
      {operable && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="フレームのメニュー"
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-600 hover:bg-black/8 hover:text-neutral-900"
            // 札を押したことにして枠を選ばない。メニューを開くだけにする
            onClick={(event) => event.stopPropagation()}
          >
            <ChevronDownIcon className="size-4" />
          </DropdownMenuTrigger>
          {/* 名前を打っている間は、閉じた後に ▼ へフォーカスを戻さない。欄からフォーカスが外れ、すぐ閉じてしまうため */}
          {/* shadcn は幅を ▼ に合わせ、最小の幅で項目の名前が折り返すので、中身に合わせる */}
          <DropdownMenuContent
            align="start"
            finalFocus={!renaming}
            className={cn(WHITE_GLASS_MENU, "w-auto")}
          >
            <DropdownMenuItem onClick={() => onRenaming(true)}>
              <PencilIcon />
              名前を変更
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <PaletteIcon />色
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className={WHITE_GLASS_MENU}>
                <DropdownMenuRadioGroup
                  value={frame.color}
                  onValueChange={(color: FrameColor) => recolorFrame(frame, color)}
                >
                  {FRAME_COLORS.map((color) => (
                    <DropdownMenuRadioItem key={color} value={color} closeOnClick>
                      <span
                        className={cn("size-3 rounded-full bg-current", frameColors[color].frame)}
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
                  value={frame.sort}
                  onValueChange={(sort: FrameSort) => sortFrame(frame, sort)}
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
              columns={frame.columns}
              onCommit={(columns) => setFrameColumns(frame, columns)}
            />
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => remove([frame])}>
              <Trash2Icon />
              フレームを削除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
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
      className="flex flex-col gap-2 px-3 py-2"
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
          <Columns3Icon className="size-4 text-neutral-600" />
          列数
        </SliderLabel>
        <span className="tabular-nums">{shown === UNLIMITED ? "∞" : shown}</span>
      </div>
    </Slider>
  );
}

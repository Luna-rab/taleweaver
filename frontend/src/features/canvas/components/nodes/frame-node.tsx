import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";
import { ChevronDownIcon, PaletteIcon, PencilIcon, Trash2Icon } from "lucide-react";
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
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { FRAME_COLORS, type FrameColor } from "@/features/canvas/domain/frame-color";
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
  const { renameFrame, recolorFrame, remove } = useCanvasEdit();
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
              <DropdownMenuContent align="start" finalFocus={!editing}>
                <DropdownMenuItem onClick={() => setEditing(true)}>
                  <PencilIcon />
                  名前を変える
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <PaletteIcon />色
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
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

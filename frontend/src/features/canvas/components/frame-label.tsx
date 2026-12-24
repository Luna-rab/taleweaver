import { useViewportStore } from "@xyflow/react";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import { type KeyboardEvent, type RefObject, type SyntheticEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { SCREEN_POPUP } from "@/components/screen-control";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FramePanel } from "@/features/canvas/components/frame-panel";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import { useIsLocked } from "@/features/canvas/use-locked";

/** ノードのドラッグ・クリック・右クリック・キーの操作に渡さない。portal に描くパネルの操作も、React ではノードまで届く。 */
const stop = (event: SyntheticEvent) => event.stopPropagation();

/**
 * ▼ を開くキーと矢印キーだけを止め、ノードを選んだり動かしたりさせない。ほかのキーは通す。
 * パネルを閉じるとフォーカスは ▼ に戻り、止めたキーは document まで届かないので、全部止めると
 * 元に戻す・消すなどのショートカットが効かなくなるため。
 */
const stopNodeKeys = (event: KeyboardEvent) => {
  if (event.key === "Enter" || event.key === " " || event.key.startsWith("Arrow"))
    event.stopPropagation();
};

/**
 * 枠の名前・枚数・▼ のパネルを、枠の左上の線に付箋のように貼る札。枠のノードの中に置き、つかむと枠が動く。
 * 紙の色は枠の色から作り、名前は人が付けたものなので手書きの書体で書く。
 * 押して選ぶのは、ノードのハンドラー（canvas-view の onNodeClick）が受ける。
 * 枠はどのカードよりも下に描くので、札も、枠の上の線に重ねて置いたカードの下に隠れる。
 */
export function FrameLabel({
  frame,
  dragging,
  draggable,
}: {
  frame: Frame;
  /** 自分がドラッグしているか。影を広げ、紙を持ち上げて見せる。 */
  dragging: boolean;
  /**
   * つかんだり押して選んだりできるか。できない間（ペンなどを持っている間を含む）は、札の上からも線を描けるよう
   * マウスを素通りさせる。▼ と名前の欄はその間も押せる。
   */
  draggable: boolean;
}) {
  const { t } = useTranslation();
  const locked = useIsLocked(frame.id);
  const { renameFrame } = useCanvasEdit();
  const label = useRef<HTMLDivElement>(null);
  const [renaming, setRenaming] = useState(false);
  // 画面の拡大と縮小によらず、文字の大きさを変えない
  const scale = useViewportStore(({ transform: [, , zoom] }) => 1 / zoom);
  return (
    <div
      ref={label}
      className={cn(
        "absolute bottom-full left-3 flex h-9 w-max max-w-80 origin-bottom-left items-center gap-2 pr-2.5 pl-3.5",
        draggable && "pointer-events-auto cursor-grab active:cursor-grabbing",
      )}
      // 札の真ん中を上の線に載せる。縮小したときは上にだけ大きくする。下に広げると、中のカードに隠れるため
      style={{
        transform: `translateY(${50 * Math.min(1, scale)}%) scale(${scale}) rotate(-1.5deg)`,
      }}
      onDoubleClick={() => setRenaming(true)}
    >
      <Paper lifted={dragging} />
      {renaming ? (
        <input
          aria-label={t("frame.name")}
          // nodrag: 打った文字をドラッグで選んでも、枠を動かさない
          className="nodrag pointer-events-auto min-w-0 cursor-text rounded-sm bg-background/70 px-1.5 font-marker text-xl leading-snug text-foreground outline-none select-text"
          defaultValue={frame.name}
          ref={(input) => input?.select()}
          onBlur={(event) => {
            if (event.currentTarget.value !== frame.name)
              renameFrame(frame, event.currentTarget.value);
            setRenaming(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = frame.name;
            if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
          }}
        />
      ) : (
        <span className="min-w-0 truncate font-marker text-xl leading-snug text-foreground">
          {frame.name}
        </span>
      )}
      <span className="shrink-0 text-xs font-medium text-control-foreground tabular-nums">
        {t("common.cards", { count: frame.cardCount })}
      </span>
      {!locked && (
        <FrameMenu
          frame={frame}
          anchor={label}
          renaming={renaming}
          onRename={() => setRenaming(true)}
        />
      )}
    </div>
  );
}

/**
 * 札の右端の ▼ と、それで開くパネル。開いているかをここで持つのは、ほかの人が枠を動かし始めて ▼ ごと消えたら
 * 閉じたことにするため。札が持つと、動かし終えたときにパネルがひとりでに開き直す。
 */
function FrameMenu({
  frame,
  anchor,
  renaming,
  onRename,
}: {
  frame: Frame;
  /** パネルの左端をそろえる札。▼ にそろえず、札から開いたように見せる。 */
  anchor: RefObject<HTMLDivElement | null>;
  renaming: boolean;
  onRename: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div
      className="nodrag pointer-events-auto flex shrink-0"
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      onKeyDown={stopNodeKeys}
    >
      {/* 色とスライダーも並べるので、項目を矢印キーで選ぶ Menu ではなく、Tab で移る Popover にする */}
      {/* modal: 閉じようとしてキャンバスを押したときに、持っているペンで点を描いたりテキストを置いたりしない */}
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger
          aria-label={t("frame.menu")}
          className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-control-foreground hover:bg-foreground/8 hover:text-foreground aria-expanded:bg-foreground/8"
        >
          <ChevronDownIcon className="size-4" />
        </PopoverTrigger>
        <PopoverContent
          aria-label={t("frame.menu")}
          anchor={anchor}
          align="start"
          sideOffset={6}
          // 名前を打っている間は、閉じた後に ▼ へフォーカスを戻さない。欄からフォーカスが外れ、すぐ閉じてしまうため
          finalFocus={!renaming}
          // パネルの中で押したキーで、後ろのキャンバスのショートカットを動かさない
          onKeyDown={stop}
          className={cn(SCREEN_POPUP, "w-auto gap-1.5")}
        >
          <FramePanel
            frame={frame}
            onRename={() => {
              setOpen(false);
              onRename();
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * 付箋の紙。枠の色（currentColor）を薄めた透けない色で、右上の角を手前に折る。文字の後ろに敷く。
 * 影は box-shadow だと角を切る clip-path で一緒に切れるので、切った要素の外側に drop-shadow で付ける。
 */
function Paper({ lifted }: { lifted: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 -z-1 transition-[filter] duration-150 motion-reduce:transition-none",
        lifted
          ? "filter-[drop-shadow(0_1px_1px_--alpha(var(--shade)/20%))_drop-shadow(0_7px_6px_--alpha(var(--shade)/25%))]"
          : "filter-[drop-shadow(0_1px_1px_--alpha(var(--shade)/20%))_drop-shadow(0_2px_2px_--alpha(var(--shade)/14%))]",
      )}
    >
      <div className="absolute inset-0 bg-[color-mix(in_oklab,currentColor_26%,var(--background))] [clip-path:polygon(0_0,calc(100%-12px)_0,100%_12px,100%_100%,0_100%)]" />
      {/* 折り返した紙の裏 */}
      <div className="absolute top-0 right-0 size-3 rounded-bl-xs bg-[color-mix(in_oklab,currentColor_55%,var(--background))] [clip-path:polygon(0_0,100%_100%,0_100%)]" />
    </div>
  );
}

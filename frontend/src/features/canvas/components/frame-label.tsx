import { useViewportStore } from "@xyflow/react";
import { cn } from "cn";
import {
  ArrowDownAZIcon,
  ChevronDownIcon,
  Columns3Icon,
  PaletteIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import { useTranslation } from "react-i18next";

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
import { frameColors } from "@/features/canvas/appearance/colors";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import {
  FRAME_COLORS,
  FRAME_SORTS,
  type FrameColor,
  type FrameSort,
} from "@/features/canvas/domain/frame-settings";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";

/** ノードのドラッグ・クリック・右クリック・キーの操作に渡さない。portal に描くメニューの操作も、React ではノードまで届く。 */
const stop = (event: SyntheticEvent) => event.stopPropagation();

/**
 * 枠の名前・枚数・▼ のメニューを、枠の左上の線に付箋のように貼る札。枠のノードの中に置き、つかむと枠が動く。
 * 紙の色は枠の色から作り、名前は人が付けたものなので手書きの書体で書く。
 * 押して選ぶのは、ノードのハンドラー（canvas-view の onNodeClick）が受ける。
 * 枠はどのカードよりも下に描くので、札も、枠の上の線に重ねて置いたカードの下に隠れる。
 */
export function FrameLabel({
  frame,
  dragging,
  operable,
}: {
  frame: Frame;
  /** 自分がドラッグしているか。影を広げ、紙を持ち上げて見せる。 */
  dragging: boolean;
  /** 動かしたり押したりできるか。できなければマウスを素通りさせ、▼ も出さない。 */
  operable: boolean;
}) {
  const { t } = useTranslation();
  const { renameFrame, recolorFrame, setFrameColumns, sortFrame, remove } = useCanvasEdit();
  const [renaming, setRenaming] = useState(false);
  // 画面の拡大と縮小によらず、文字の大きさを変えない
  const scale = useViewportStore(({ transform: [, , zoom] }) => 1 / zoom);
  return (
    <div
      className={cn(
        "absolute bottom-full left-3 flex h-9 w-max max-w-80 origin-bottom-left items-center gap-2 pr-2.5 pl-3.5",
        operable && "pointer-events-auto cursor-grab active:cursor-grabbing",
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
          className="nodrag min-w-0 cursor-text rounded-sm bg-white/70 px-1.5 font-marker text-xl leading-snug text-neutral-900 outline-none select-text"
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
        <span className="min-w-0 truncate font-marker text-xl leading-snug text-neutral-900">
          {frame.name}
        </span>
      )}
      <span className="shrink-0 text-xs font-medium text-neutral-700 tabular-nums">
        {t("common.cards", { count: frame.cardCount })}
      </span>
      {operable && (
        <div
          className="nodrag flex shrink-0"
          onClick={stop}
          onDoubleClick={stop}
          onContextMenu={stop}
          onKeyDown={stop}
        >
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("frame.menu")}
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-700 hover:bg-black/8 hover:text-neutral-900"
            >
              <ChevronDownIcon className="size-4" />
            </DropdownMenuTrigger>
            {/* 名前を打っている間は、閉じた後に ▼ へフォーカスを戻さない。欄からフォーカスが外れ、すぐ閉じてしまうため */}
            {/* shadcn は幅を ▼ に合わせ、最小の幅で項目の名前が折り返すので、中身に合わせる */}
            <DropdownMenuContent align="start" finalFocus={!renaming} className="w-auto">
              <DropdownMenuItem onClick={() => setRenaming(true)}>
                <PencilIcon />
                {t("common.rename")}
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <PaletteIcon />
                  {t("frame.color")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={frame.color}
                    onValueChange={(color: FrameColor) => recolorFrame(frame, color)}
                  >
                    {FRAME_COLORS.map((color) => (
                      <DropdownMenuRadioItem key={color} value={color} closeOnClick>
                        <span
                          className={cn("size-3 rounded-full bg-current", frameColors[color])}
                        />
                        {t(`color.${color}`)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowDownAZIcon />
                  {t("frame.sort")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={frame.sort}
                    onValueChange={(sort: FrameSort) => sortFrame(frame, sort)}
                  >
                    {FRAME_SORTS.map((sort) => (
                      <DropdownMenuRadioItem key={sort} value={sort} closeOnClick>
                        {t(`frame.sortBy.${sort}`)}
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
                {t("frame.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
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
          ? "filter-[drop-shadow(0_1px_1px_rgb(15_23_42/0.2))_drop-shadow(0_7px_6px_rgb(15_23_42/0.25))]"
          : "filter-[drop-shadow(0_1px_1px_rgb(15_23_42/0.2))_drop-shadow(0_2px_2px_rgb(15_23_42/0.14))]",
      )}
    >
      <div className="absolute inset-0 bg-[color-mix(in_oklab,currentColor_26%,white)] [clip-path:polygon(0_0,calc(100%-12px)_0,100%_12px,100%_100%,0_100%)]" />
      {/* 折り返した紙の裏 */}
      <div className="absolute top-0 right-0 size-3 rounded-bl-xs bg-[color-mix(in_oklab,currentColor_55%,white)] [clip-path:polygon(0_0,100%_100%,0_100%)]" />
    </div>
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
          {t("frame.columns")}
        </SliderLabel>
        <span className="tabular-nums">{shown === UNLIMITED ? "∞" : shown}</span>
      </div>
    </Slider>
  );
}

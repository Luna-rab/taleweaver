import { Panel } from "@xyflow/react";
import { cn } from "cn";
import { EraserIcon, MousePointer2Icon, TypeIcon } from "lucide-react";
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { SCREEN_CONTROL } from "@/components/screen-control";
import { Shortcut } from "@/components/shortcut";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { inkColors } from "@/features/canvas/appearance/colors";
import { SignPen } from "@/features/canvas/components/sign-pen";
import type { Text } from "@/features/canvas/domain/canvas/canvas";
import { INK_COLORS, type InkColor } from "@/features/canvas/domain/ink";
import {
  type DrawingTool,
  PEN_WIDTHS,
  type Tool,
  TOOL_KEYS,
} from "@/features/canvas/use-drawing-tool";

/**
 * キャンバスの下の端に付ける、道具を持ち替えるトレイ。左から、選ぶ・色ごとのペン・テキスト・消しゴムを並べる。
 * ペンは色ごとに入れておき、押すと色と道具を 1 回で持ち替える。持っているペンだけを持ち上げて目立たせる。
 * ペンを持っている間は太さを、テキストを持っているかテキストを選んでいる間は色と文字の大きさを、
 * トレイのすぐ上の帯に出す。ReactFlow の子に置く。
 * テキストを選んでいれば、色と文字の大きさは選んだテキストに書き、次に置くテキストにも使う。
 */
export function DrawingToolbar({
  drawing,
  selectedText,
  onTextStyle,
  onFontSizePreview,
}: {
  drawing: DrawingTool;
  /** 選んでいるテキストのうち 1 つ。色と文字の大きさを出すのに使う。テキストを選んでいなければ null。 */
  selectedText: Text | null;
  onTextStyle: (style: { ink?: InkColor; fontSize?: number }) => void;
  /** 文字の大きさを打っている途中の値。打ち終えたか、数として読めなければ null。 */
  onFontSizePreview: (size: number | null) => void;
}) {
  const { t } = useTranslation();
  const { tool, setTool, penInk, setPenInk, textInk, setTextInk } = drawing;
  const { penWidth, setPenWidth, fontSize, setFontSize } = drawing;
  // ペンを持っているときは太さの帯だけを出す。テキストを選んだままペンを持つと、帯が 2 本重なるため
  const styling = tool !== "pen" && (tool === "text" || selectedText !== null);
  return (
    // 太さや色の帯は、トレイの上に別に出す。トレイの中に足すとトレイの幅が変わって中央に寄せ直され、
    // 持ち替えるたびにペンやボタンが横にずれるため。
    // 板の下の端に付けるので、React Flow の余白（15px）を消す。React Flow は余白の分だけ左へずらして中央に
    // 寄せているので、ずらす量も -50% だけに戻す。
    // 幅は左右に 4rem ずつ空け、左下の拡大・縮小のボタン（左から 52px まで）に重ねない。狭い画面では横にスクロールさせる
    <Panel
      position="bottom-center"
      className="m-0! flex max-w-[calc(100%-8rem)] flex-col items-center gap-2 [transform:translateX(-50%)]!"
    >
      {tool === "pen" && (
        <div className={BAND}>
          {PEN_WIDTHS.map((width) => (
            <ToolButton
              key={width}
              label={t("drawing.penWidth", { width })}
              pressed={penWidth === width}
              onClick={() => setPenWidth(width)}
            >
              <span
                aria-hidden
                className={cn(
                  "rounded-full bg-current",
                  { 2: "size-1", 4: "size-1.5", 8: "size-2.5", 16: "size-4" }[width],
                )}
              />
            </ToolButton>
          ))}
        </div>
      )}
      {styling && (
        <div className={BAND}>
          <InkPicker
            value={selectedText?.ink ?? textInk}
            onChange={(color) => {
              setTextInk(color);
              if (selectedText !== null) onTextStyle({ ink: color });
            }}
          />
          <Divider />
          <FontSizeInput
            // 選んだテキストを替えたら、そのテキストの大きさを出し直す
            key={selectedText?.fontSize ?? fontSize}
            value={selectedText?.fontSize ?? fontSize}
            onPreview={onFontSizePreview}
            onCommit={(size) => {
              setFontSize(size);
              if (selectedText !== null) onTextStyle({ fontSize: size });
            }}
          />
        </div>
      )}
      {/*
        板の下の端に付け、浮かせない（影を付けない）。狭い画面では、ボタンを小さくせずに中を横にスクロールさせる。
        持っているペンはトレイの上の端からはみ出させる。横にスクロールさせる要素は縦にはみ出したものも切るので、
        スクロールする要素の上に、はみ出す高さ（pt-2）の余白を取り、トレイの地はその下の部分にだけ敷く。
        上の透明な部分は押せないようにし、キャンバスの操作を邪魔しない。トレイの高さはペンのボタン（h-10）で決まる
      */}
      <div className="relative max-w-full">
        <div className="absolute inset-x-0 top-2 bottom-0 rounded-t-xl border border-b-0 border-black/10 bg-white" />
        <div className="pointer-events-none relative flex items-center overflow-x-auto overflow-y-hidden px-1.5 pt-2 *:pointer-events-auto">
          <ToolButtons tools={BEFORE_PENS} current={tool} onSelect={setTool} />
          <Divider />
          {INK_COLORS.map((color) => (
            <PenButton
              key={color}
              color={color}
              held={tool === "pen" && penInk === color}
              // P は最後に持った色のペンを持つので、その色のペンにだけキーを添える
              keys={penInk === color ? TOOL_KEYS.pen : undefined}
              onClick={() => {
                setPenInk(color);
                setTool("pen");
              }}
            />
          ))}
          <Divider />
          <ToolButtons tools={AFTER_PENS} current={tool} onSelect={setTool} />
        </div>
      </div>
    </Panel>
  );
}

/** トレイの上に出す、太さや色の帯。 */
const BAND = cn(SCREEN_CONTROL, "flex items-center gap-1 rounded-full p-1");

/** トレイでペンの左と右に並べる道具。ペンは色ごとに PenButton で並べる。 */
const BEFORE_PENS = [{ name: "select", icon: <MousePointer2Icon /> }] as const;
const AFTER_PENS = [
  { name: "text", icon: <TypeIcon /> },
  { name: "eraser", icon: <EraserIcon /> },
] as const;

function ToolButtons({
  tools,
  current,
  onSelect,
}: {
  tools: readonly { name: Exclude<Tool, "pen">; icon: ReactNode }[];
  current: Tool;
  onSelect: (tool: Tool) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 gap-0.5">
      {tools.map(({ name, icon }) => (
        <ToolButton
          key={name}
          label={t(`drawing.tool.${name}`)}
          keys={TOOL_KEYS[name]}
          pressed={current === name}
          size="icon"
          onClick={() => onSelect(name)}
        >
          {icon}
        </ToolButton>
      ))}
    </div>
  );
}

/**
 * トレイに入れた 1 色のペン。押せる範囲はトレイの中だけにし、ペンはそこからはみ出して描く。
 * 入れてあるペンは頭だけをトレイから出し、持っているペンはトレイの上の端から持ち上げて長く見せる。
 */
function PenButton({
  color,
  held,
  keys,
  onClick,
}: {
  color: InkColor;
  held: boolean;
  keys: string | undefined;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const label = t("drawing.penOf", { color: t(`color.${color}`) });
  return (
    <LabeledTooltip
      label={label}
      keys={keys}
      render={
        <button
          type="button"
          aria-label={label}
          aria-pressed={held}
          onClick={onClick}
          // 押せる範囲はペンを描いた幅より広く取る。ペンは細いので、描いた幅だけだと押しにくい
          className="group relative h-10 w-8 shrink-0 cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-selection/60"
        >
          {/*
            ペンの高さ（h-12）はボタン（h-10）より 8px 高く、トレイの上の余白（pt-2）と同じだけはみ出す。
            下をボタンの下にそろえて置き、入れてあるときは下げて、頭だけをトレイの中に見せる。
            はみ出した下は、スクロールする要素が切る
          */}
          <SignPen
            className={cn(
              "absolute bottom-0 left-1/2 h-12 w-3.5 -translate-x-1/2 transition-transform duration-150 ease-out motion-reduce:transition-none",
              inkColors[color],
              held ? "translate-y-0" : "translate-y-4 group-hover:translate-y-3",
            )}
          />
        </button>
      }
    />
  );
}

/** 道具の名前と、あればキーを添える Tooltip。render の要素を、それを開くボタンにする。 */
function LabeledTooltip({
  label,
  keys,
  render,
}: {
  label: string;
  keys: string | undefined;
  render: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={render} />
      <TooltipContent>
        {label}
        {keys !== undefined && <Shortcut keys={keys} />}
      </TooltipContent>
    </Tooltip>
  );
}

const Divider = () => (
  <Separator orientation="vertical" className="mx-1 self-center! data-vertical:h-5 bg-black/10" />
);

function ToolButton({
  label,
  keys,
  pressed,
  keepFocus = false,
  size = "icon-lg",
  onClick,
  children,
}: {
  label: string;
  keys?: string;
  pressed: boolean;
  /** トレイの中では、トレイを細くするため小さくする。 */
  size?: "icon" | "icon-lg";
  /**
   * 押してもフォーカスを取らない。テキストを打ちながら色を替えられるよう、色のボタンで使う。
   * 道具のボタンはフォーカスを取り、打っている欄を離れさせて中身を書く。開いたまま道具を替えると、
   * 書かれないテキストがほかの人から触れないまま残るため。
   */
  keepFocus?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <LabeledTooltip
      label={label}
      keys={keys}
      render={
        <Button
          variant="ghost"
          size={size}
          aria-label={label}
          aria-pressed={pressed}
          onMouseDown={keepFocus ? (event) => event.preventDefault() : undefined}
          onClick={onClick}
          className={cn(
            "rounded-full",
            pressed
              ? "bg-neutral-900 text-white hover:bg-neutral-900 hover:text-white"
              : "hover:bg-black/6",
          )}
        >
          {children}
        </Button>
      }
    />
  );
}

function InkPicker({ value, onChange }: { value: InkColor; onChange: (color: InkColor) => void }) {
  const { t } = useTranslation();
  return INK_COLORS.map((color) => (
    <ToolButton
      key={color}
      label={t(`color.${color}`)}
      pressed={false}
      keepFocus
      onClick={() => onChange(color)}
    >
      <span
        aria-hidden
        className={cn(
          "size-5 rounded-full bg-current",
          inkColors[color],
          value === color && "ring-2 ring-neutral-900 ring-offset-2",
        )}
      />
    </ToolButton>
  ));
}

/** 打った文字の大きさ。正の数として読めなければ null。 */
function sizeOf(draft: string): number | null {
  const size = Number(draft);
  return Number.isFinite(size) && size > 0 ? size : null;
}

/**
 * 文字の大きさを数で打つ欄。打っている間は書かず、Enter か欄を離れたときに 1 回だけ書く。
 * 1 文字ごとに書くと、「24」を打つ途中の「2」で書いた値がほかの人に届き、元に戻す操作も増えるため。
 * 打っている間の値は onPreview で渡し、選んでいるテキストを書く前にその大きさで見せる。
 */
function FontSizeInput({
  value,
  onPreview,
  onCommit,
}: {
  value: number;
  onPreview: (size: number | null) => void;
  onCommit: (size: number) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(String(value));
  // 打ち終える前に欄が消えたら（ほかの人が大きさを変えて作り直したときなど）、書く前の大きさで見せるのをやめる。
  // 消える欄では onBlur が呼ばれないことがある
  const clearPreview = useEffectEvent(() => onPreview(null));
  useEffect(() => () => clearPreview(), []);
  const commit = () => {
    const size = sizeOf(draft);
    onPreview(null);
    if (size === null) setDraft(String(value));
    else onCommit(size);
  };
  return (
    <label className="flex items-center gap-1 pr-3 pl-1 text-xs whitespace-nowrap text-neutral-500">
      {t("drawing.fontSize")}
      <input
        type="number"
        min={1}
        inputMode="numeric"
        aria-label={t("drawing.fontSizeLabel")}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onPreview(sizeOf(event.target.value));
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) commit();
        }}
        className="h-8 w-14 rounded-md bg-black/5 px-2 text-sm text-neutral-900 tabular-nums outline-none focus:ring-2 focus:ring-selection/60"
      />
      px
    </label>
  );
}

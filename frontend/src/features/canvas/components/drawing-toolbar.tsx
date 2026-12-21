import { Panel } from "@xyflow/react";
import { cn } from "cn";
import { EraserIcon, MousePointer2Icon, PenLineIcon, TypeIcon } from "lucide-react";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { SCREEN_CONTROL } from "@/components/screen-control";
import { Shortcut } from "@/components/shortcut";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { inkColors } from "@/features/canvas/appearance/colors";
import type { Text } from "@/features/canvas/domain/canvas/canvas";
import { INK_COLORS, type InkColor } from "@/features/canvas/domain/ink";
import {
  type DrawingTool,
  PEN_WIDTHS,
  type Tool,
  TOOL_KEYS,
} from "@/features/canvas/use-drawing-tool";

const tools = [
  { name: "select", icon: <MousePointer2Icon /> },
  { name: "pen", icon: <PenLineIcon /> },
  { name: "eraser", icon: <EraserIcon /> },
  { name: "text", icon: <TypeIcon /> },
] as const satisfies readonly { name: Tool; icon: ReactNode }[];

/**
 * キャンバスの下の中央に出す、道具を持ち替える帯。ペンを持っている間は色と太さを、テキストを持っているか
 * テキストを選んでいる間は色と文字の大きさを、その上の帯に並べる。ReactFlow の子に置く。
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
  const { tool, setTool, ink, setInk, penWidth, setPenWidth, fontSize, setFontSize } = drawing;
  const styling = tool === "text" || selectedText !== null;
  return (
    // 色や大きさの帯は、道具の帯の上に別に出す。同じ帯に並べると、帯の幅が変わって中央に寄せ直され、
    // 道具を持ち替えるたびに道具のボタンが横にずれるため
    <Panel position="bottom-center" className="m-4! flex flex-col items-center gap-2">
      {(tool === "pen" || styling) && (
        <div className={cn(SCREEN_CONTROL, "flex items-center gap-1 rounded-full p-1")}>
          <InkPicker
            value={tool === "pen" ? ink : (selectedText?.ink ?? ink)}
            onChange={(color) => {
              setInk(color);
              if (tool !== "pen" && selectedText !== null) onTextStyle({ ink: color });
            }}
          />
          <Divider />
          {tool === "pen" ? (
            PEN_WIDTHS.map((width) => (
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
            ))
          ) : (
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
          )}
        </div>
      )}
      <div className={cn(SCREEN_CONTROL, "flex items-center gap-1 rounded-full p-1")}>
        {tools.map(({ name, icon }) => (
          <ToolButton
            key={name}
            label={t(`drawing.tool.${name}`)}
            keys={TOOL_KEYS[name]}
            pressed={tool === name}
            onClick={() => setTool(name)}
          >
            {icon}
          </ToolButton>
        ))}
      </div>
    </Panel>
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
  onClick,
  children,
}: {
  label: string;
  keys?: string;
  pressed: boolean;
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
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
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
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {keys !== undefined && <Shortcut keys={keys} />}
      </TooltipContent>
    </Tooltip>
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

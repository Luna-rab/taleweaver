import { Panel } from "@xyflow/react";
import { cn } from "cn";
import { EraserIcon, FrameIcon, MousePointer2Icon, TypeIcon } from "lucide-react";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import { SCREEN_CONTROL } from "@/components/screen-control";
import { Button } from "@/components/ui/button";
import { inkColors } from "@/features/canvas/appearance/colors";
import { ColorSwatches } from "@/features/canvas/components/color-swatches";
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
 * キャンバスの下の端の近くに浮かせる、道具を持ち替えるトレイ。左から、選ぶ・色ごとのペン・テキスト・フレーム・消しゴムを並べる。
 * ペンは色ごとに入れておき、押すと色と道具を 1 回で持ち替える。持っているペンだけを持ち上げて目立たせる。
 * ペンを持っている間は太さを、テキストを持っているかテキストを選んでいる間は色と文字の大きさを、
 * トレイの上の端に開く段に出す。ReactFlow の子に置く。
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
  // トレイの上の端に開く段。テキストを選んだままペンを持ったときは、ペンの太さの段を出す
  const drawer = tool === "pen" ? "pen" : tool === "text" || selectedText !== null ? "text" : null;
  return (
    // React Flow の余白は Tailwind の土台が 0 にする。React Flow は余白の分だけ左へずらして中央に寄せているので、
    // ずらす量を -50% だけに戻す。
    // 幅は左右に 4rem ずつ空け、左下の拡大・縮小のボタン（左から 56px まで）に重ねない。指で使う端末ではそのボタンを出さないので、
    // 幅いっぱいまで使う。それでも入らなければ、ボタンを小さくせずに横にスクロールさせる
    <Panel
      position="bottom-center"
      className="pointer-events-none mb-2 max-w-[calc(100%-8rem)] pointer-coarse:max-w-full transform-[translateX(-50%)] text-control-foreground"
    >
      {/*
        持っているペンはトレイの上の端からはみ出させる。横にスクロールさせる要素は縦にはみ出したものも切るので、
        スクロールする要素の上に、はみ出す高さ（pt-2）の余白を取り、段を開いていないときは、トレイの地を
        その下の部分にだけ敷く。上の透明な部分は押せないようにし、キャンバスの操作を邪魔しない。
        トレイの高さはペンのボタン（h-10）で決まる。
        トレイの幅か高さが変わったら、パネルがトレイを避ける大きさ（appearance/panel-box.ts の TRAY）と、
        指で使う端末でトレイの上に置くボタンとメニューの位置（add-card-panel.tsx の AddCardOpener と、
        menus/selection-toolbar.tsx の TRAY_CLEARANCE）も直す
      */}
      <div
        className={cn(
          SCREEN_CONTROL,
          "pointer-events-auto absolute inset-x-0 bottom-0 rounded-[1.25rem]",
          drawer === null ? "top-2" : "top-0",
        )}
      />
      {drawer === "pen" && (
        <div className={cn(DRAWER, "gap-2.5", inkColors[penInk])}>
          {PEN_WIDTHS.map((width) => (
            <LabeledTooltip
              key={width}
              label={t("drawing.penWidth", { width })}
              render={
                <button
                  type="button"
                  aria-pressed={penWidth === width}
                  onClick={() => setPenWidth(width)}
                  className="grid h-7 w-12 shrink-0 cursor-pointer place-items-center rounded-full bg-canvas opacity-60 ring-offset-2 ring-offset-background outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-selection aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-selection"
                >
                  {/* 引ける線を、持っているペンの色と太さで見せる。黒い線も見えるよう、ボードと同じ地に描く */}
                  <span
                    aria-hidden
                    className="w-7 rounded-full bg-current"
                    style={{ height: width }}
                  />
                </button>
              }
            />
          ))}
        </div>
      )}
      {drawer === "text" && (
        <div className={DRAWER}>
          <ColorSwatches
            colors={INK_COLORS}
            classes={inkColors}
            value={selectedText?.ink ?? textInk}
            onChange={(color) => {
              setTextInk(color);
              if (selectedText !== null) onTextStyle({ ink: color });
            }}
          />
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
      <div className="pointer-events-none relative flex items-center gap-3 overflow-x-auto overflow-y-hidden pointer-coarse:gap-1.5 px-1 pt-2 *:pointer-events-auto">
        <ToolButtons tools={BEFORE_PENS} current={tool} onSelect={setTool} />
        <div className="flex">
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
        </div>
        <ToolButtons tools={AFTER_PENS} current={tool} onSelect={setTool} />
      </div>
    </Panel>
  );
}

/**
 * トレイの上の端に開く、太さや色の段。w-0 と min-w-full で、段の中身がトレイの幅を広げないようにする。
 * 幅が変わるとトレイが中央に寄せ直され、持ち替えるたびにペンやボタンが横にずれるため。
 */
const DRAWER =
  "pointer-events-auto relative flex h-10 w-0 min-w-full items-center justify-center-safe gap-3 overflow-x-auto px-1.5";

/** トレイでペンの左と右に並べる道具。ペンは色ごとに PenButton で並べる。 */
const BEFORE_PENS = [{ name: "select", icon: <MousePointer2Icon /> }] as const;
const AFTER_PENS = [
  { name: "text", icon: <TypeIcon /> },
  { name: "frame", icon: <FrameIcon /> },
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
        <LabeledTooltip
          key={name}
          label={t(`drawing.tool.${name}`)}
          keys={TOOL_KEYS[name]}
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-pressed={current === name}
              // 押すとフォーカスを取り、打っている欄を離れさせて中身を書く。色の丸（ColorSwatches）のように
              // フォーカスを取らないままだと、欄を開いたまま道具が替わり、書かれないテキストがほかの人から
              // 触れないまま残るため
              onClick={() => onSelect(name)}
              className="rounded-full aria-pressed:bg-muted aria-pressed:text-selection"
            >
              {icon}
            </Button>
          }
        />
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
  return (
    <LabeledTooltip
      label={t("drawing.penOf", { color: t(`color.${color}`) })}
      keys={keys}
      render={
        <button
          type="button"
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
              // 細く暗い縁で、ペンの白い先を明るいトレイと見分ける
              "filter-[drop-shadow(0_0_0.5px_var(--foreground))] absolute bottom-0 left-1/2 h-12 w-3.5 -translate-x-1/2 transition-transform duration-150 ease-out motion-reduce:transition-none",
              inkColors[color],
              held ? "translate-y-0" : "translate-y-4 group-hover:translate-y-3",
            )}
          />
        </button>
      }
    />
  );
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
    <label className="flex shrink-0 items-center gap-1 text-xs whitespace-nowrap">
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
        className="h-7 w-12 rounded-lg bg-foreground/5 px-2 text-sm pointer-coarse:text-base text-foreground tabular-nums outline-none focus:ring-2 focus:ring-selection/60"
      />
      px
    </label>
  );
}

import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { DEFAULT_INK, type InkColor } from "@/features/canvas/domain/ink";
import { DEFAULT_TEXT_STYLE } from "@/features/canvas/domain/text-settings";
import type { CanvasShortcuts } from "@/features/canvas/use-canvas-shortcuts";

/** キャンバスの上で左ボタンが何をするか。テキストとフレームは、押したところに 1 つ置くと選ぶ道具に戻る。 */
export type Tool = "select" | "pen" | "eraser" | "text" | "frame";

/** 道具を持ち替えるキー。ボタンの説明にも出す。 */
export const TOOL_KEYS = {
  select: "v",
  pen: "p",
  eraser: "e",
  text: "t",
  frame: "f",
} as const satisfies Record<Tool, string>;

/** ペンの太さの選択肢（キャンバスの上の px）。 */
export const PEN_WIDTHS = [2, 4, 8, 16] as const;

/**
 * 持っている道具と、ペンの色・太さ、テキストの色・文字の大きさ。自分の画面だけの状態で、ほかの人には配らない。
 * キーで持ち替える。
 */
export function useDrawingTool(shortcuts: CanvasShortcuts) {
  const [tool, setTool] = useState<Tool>("select");
  // ペンとテキストで色を分ける。共有すると、ペンを持ち替えただけで次に打つテキストの色まで変わるため
  const [penInk, setPenInk] = useState<InkColor>(DEFAULT_INK);
  const [textInk, setTextInk] = useState<InkColor>(DEFAULT_INK);
  const [penWidth, setPenWidth] = useState<number>(4);
  const [fontSize, setFontSize] = useState<number>(DEFAULT_TEXT_STYLE.fontSize);

  useHotkeys(TOOL_KEYS.select, () => setTool("select"), shortcuts);
  useHotkeys(TOOL_KEYS.pen, () => setTool("pen"), shortcuts);
  useHotkeys(TOOL_KEYS.eraser, () => setTool("eraser"), shortcuts);
  useHotkeys(TOOL_KEYS.text, () => setTool("text"), shortcuts);
  useHotkeys(TOOL_KEYS.frame, () => setTool("frame"), shortcuts);
  // 描いている途中や置く場所を選んでいる途中でやめるときは、選ぶ道具に戻す
  useHotkeys("escape", () => setTool("select"), shortcuts);

  return {
    tool,
    setTool,
    penInk,
    setPenInk,
    textInk,
    setTextInk,
    penWidth,
    setPenWidth,
    fontSize,
    setFontSize,
  };
}

export type DrawingTool = ReturnType<typeof useDrawingTool>;

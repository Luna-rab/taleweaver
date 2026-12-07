import { useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import type { CanvasShortcuts } from "@/features/canvas/canvas-shortcuts";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import { pileById } from "@/features/canvas/domain/canvas/queries";

/**
 * 中のカードを動かせるよう開いている束。PowerPoint のグループと同じく、ダブルクリックで開き、外を押すか Escape で閉じる。
 * 開いている束が消えたら（中のカードが 1 枚になって解けたときなど）、閉じたとみなす。
 * shortcuts は、ほかのショートカットと同じ条件で Escape を効かせるために受け取る。
 */
export function useOpenPile(canvas: Canvas, shortcuts: CanvasShortcuts) {
  const [opened, setOpened] = useState<CanvasObjectId | null>(null);
  const openPile = opened !== null && pileById(canvas, opened) !== undefined ? opened : null;
  const close = () => setOpened(null);
  useHotkeys("escape", close, { ...shortcuts, enabled: shortcuts.enabled && openPile !== null });
  return { openPile, open: (pile: CanvasObjectId) => setOpened(pile), close };
}

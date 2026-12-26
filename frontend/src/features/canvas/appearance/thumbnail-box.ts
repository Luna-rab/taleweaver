import { estimatedTextSize } from "@/features/canvas/appearance/text-look";
import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import { CARD_SIZE, type Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";

/** 縮小した絵に収める範囲の、いちばん小さい大きさ。カード 1 枚だけのキャンバスで、カードが大きくなりすぎないようにする。 */
const MIN_SIZE: Size = { width: 640, height: 360 };

/** 中身の周りに空ける幅。 */
const MARGIN = 24;

/** キャンバスの中身がすべて入る範囲。何も置いていなければ null。 */
export function thumbnailBox({ frames, cards, drawings }: Canvas): (Position & Size) | null {
  const boxes: readonly (Position & Size)[] = [
    ...frames.map(({ position, size }) => ({ ...position, ...size })),
    ...cards.map(({ position }) => ({ ...position, ...CARD_SIZE })),
    ...drawings.map((d) => ({
      ...d.position,
      ...(d.kind === "text" ? estimatedTextSize(d) : d.size),
    })),
  ];
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((b) => b.x)) - MARGIN;
  const top = Math.min(...boxes.map((b) => b.y)) - MARGIN;
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + MARGIN;
  const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + MARGIN;
  const width = Math.max(MIN_SIZE.width, right - left);
  const height = Math.max(MIN_SIZE.height, bottom - top);
  return { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height };
}

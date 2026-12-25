import type { CSSProperties } from "react";

/**
 * キャンバスの背景の点。React Flow の Background に渡し、つなぐまでの表示（CanvasLoading）も同じ点で描く。
 * Background は React Flow の中でしか描けないため、外では CSS で描く。
 */
export const CANVAS_DOTS = { color: "var(--canvas-dot)", gap: 20, size: 1 } as const;

/**
 * CANVAS_DOTS を CSS の背景で描く style。点の中心は 4 つの画素の角に来るので、React Flow と同じ直径で塗ると
 * どの画素にもかからない。直径の長さで薄れさせ、React Flow の点と同じ濃さに見せる。
 */
export const canvasDotsStyle: CSSProperties = {
  backgroundImage: `radial-gradient(circle, ${CANVAS_DOTS.color}, transparent ${CANVAS_DOTS.size}px)`,
  backgroundSize: `${CANVAS_DOTS.gap}px ${CANVAS_DOTS.gap}px`,
};

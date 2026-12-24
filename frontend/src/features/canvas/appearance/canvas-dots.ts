import type { CSSProperties } from "react";

/**
 * キャンバスの背景の点。React Flow の Background に渡し、つなぐまでの表示（CanvasLoading）も同じ点で描く。
 * Background は React Flow の中でしか描けないため、外では CSS で描く。
 */
export const CANVAS_DOTS = { color: "var(--canvas-dot)", gap: 20, size: 1 } as const;

/** CANVAS_DOTS を CSS の背景で描く style。 */
export const canvasDotsStyle: CSSProperties = {
  backgroundImage: `radial-gradient(circle, ${CANVAS_DOTS.color} ${CANVAS_DOTS.size}px, transparent ${CANVAS_DOTS.size}px)`,
  backgroundSize: `${CANVAS_DOTS.gap}px ${CANVAS_DOTS.gap}px`,
};

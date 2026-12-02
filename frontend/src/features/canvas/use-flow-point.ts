import { useReactFlow } from "@xyflow/react";

import type { Position } from "@/features/canvas/domain/position";

/** マウスか指の、画面の上の位置。 */
export type Pointer = { readonly clientX: number; readonly clientY: number };

/** 画面の上の位置を、キャンバスの上の位置に直す関数を返す。ReactFlowProvider の中で呼ぶ。 */
export function useFlowPoint(): (pointer: Pointer) => Position {
  const { screenToFlowPosition } = useReactFlow();
  return (pointer) => screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY });
}

import { createContext, use } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

/**
 * ほかの人が触っていて、自分は触れないもの（useCanvas の locked）。ノードは React Flow の nodeTypes から描かれ、
 * props で渡せないので、canvas-view が context で配る。
 * ノードの draggable では代わりにならない。ペンなどを持っている間は、触れるものも draggable が false になるため。
 */
export const LockedContext = createContext<ReadonlySet<CanvasObjectId> | null>(null);

/** ほかの人が触っていて、自分は触れないものか。LockedContext の下で呼ぶ。 */
export function useIsLocked(id: CanvasObjectId): boolean {
  const locked = use(LockedContext);
  if (locked === null) throw new Error("useIsLocked は LockedContext の下で呼ぶ");
  return locked.has(id);
}

import { useViewportStore } from "@xyflow/react";

/** カードの上に置く札とボタンに掛ける倍率。キャンバスを縮小しても、画面で等倍のときより小さくしない。 */
export function useCardControlScale(): number {
  return useViewportStore(({ transform: [, , zoom] }) => Math.max(1, 1 / zoom));
}

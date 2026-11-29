import { useState } from "react";

import { moveCard, type Board, type Position } from "@/features/board/domain/board";

/** ボードの状態を持ち、domain の関数で変える。共同編集を入れるときは、ここを Yjs の読み書きに替える。 */
export function useBoard(initial: () => Board) {
  const [board, setBoard] = useState(initial);

  return {
    board,
    moveCard: (placementId: string, position: Position) =>
      setBoard((current) => moveCard(current, placementId, position)),
  };
}

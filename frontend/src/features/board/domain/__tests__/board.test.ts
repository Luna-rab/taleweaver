import { expect, test } from "vitest";

import { moveCard, type Board } from "@/features/board/domain/board";

test("動かすと、指したものの位置だけが変わる", () => {
  const board: Board = {
    placements: [
      { id: "a", cardId: "card-1", position: { x: 0, y: 0 } },
      { id: "b", cardId: "card-1", position: { x: 10, y: 0 } },
    ],
  };

  expect(moveCard(board, "b", { x: 50, y: 60 }).placements).toEqual([
    { id: "a", cardId: "card-1", position: { x: 0, y: 0 } },
    { id: "b", cardId: "card-1", position: { x: 50, y: 60 } },
  ]);
});

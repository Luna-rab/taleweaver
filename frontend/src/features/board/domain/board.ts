export type Position = { readonly x: number; readonly y: number };

/** ボードに置いたカード 1 枚。同じカードを何枚でも置けるので、カードの id とは別に、置いたものごとに id を持つ。 */
export type Placement = {
  readonly id: string;
  readonly cardId: string;
  readonly position: Position;
};

export type Board = { readonly placements: readonly Placement[] };

export function moveCard(board: Board, placementId: string, position: Position): Board {
  return {
    placements: board.placements.map((p) => (p.id === placementId ? { ...p, position } : p)),
  };
}

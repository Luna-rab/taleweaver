export type Position = { readonly x: number; readonly y: number };

/** キャンバスに置いたカード 1 枚。同じカードを何枚でも置けるので、カードの id とは別に、置いたものごとに id を持つ。 */
export type Placement = {
  readonly id: string;
  readonly cardId: string;
  readonly position: Position;
};

/** ボードの中身。ボードの名前などは backend が持ち、中身は collab の Yjs のドキュメントが持つ。 */
export type Canvas = { readonly placements: readonly Placement[] };

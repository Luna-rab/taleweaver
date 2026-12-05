/**
 * 枠の中の並び順。custom は中のものの z の順（手で並べた順）、name はカードの名前の順。
 * 名前順の間の z は、名前が同じものどうしの並びにだけ使う。枠にものを入れたときと custom に戻すときに、
 * 見えている並びで書き直すため、名前順にする前の並びは残らない（frontend/docs/board.md）。
 */
export const FRAME_SORTS = ["custom", "name"] as const;
export type FrameSort = (typeof FRAME_SORTS)[number];

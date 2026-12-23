/** 枠に付けられる色。決めた中から選ばせ、どの色でもカードと名前が読めるようにする。 */
export const FRAME_COLORS = [
  "gray",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "sky",
  "violet",
  "pink",
] as const;
export type FrameColor = (typeof FRAME_COLORS)[number];

/**
 * 枠の中の並び順。custom は中のカードの z の順（手で並べた順）、auto はコストや属性などで決まる順（card-order.ts）。
 * auto の間の z は、順が同じカードどうしの並びにだけ使う。枠にカードを入れたときと custom に戻すときに、
 * 見えている並びで書き直すため、auto にする前の並びは残らない（frontend/docs/board.md）。
 */
export const FRAME_SORTS = ["custom", "auto"] as const;
export type FrameSort = (typeof FRAME_SORTS)[number];

/**
 * 枠ごとに選ぶ設定。Yjs のドキュメントには、設定ごとに枠の欄として持つ。2 人が同時に別の設定を変えても、
 * 両方残すため（frontend/docs/board.md）。設定を足すときは、この型と DEFAULT_FRAME_SETTINGS に足せば、
 * 読み替え・コピー・変更の当て方は型に従って引き継ぐ。Yjs から読むときの zod のスキーマは型が合わないと止まる。
 */
export type FrameSettings = {
  readonly name: string;
  readonly color: FrameColor;
  /** 1 行に並べる数。null なら数を決めず、1 行に並べる。 */
  readonly columns: number | null;
  readonly sort: FrameSort;
};

/**
 * 新しく作る枠の、名前のほかの設定。名前は作った人の画面の言語で付けるので、作るときに受け取る。
 * 横の枚数は、中のカードが増えたら枠を下に伸ばす数。
 */
export const DEFAULT_FRAME_SETTINGS: Omit<FrameSettings, "name"> = {
  color: "gray",
  columns: 6,
  sort: "custom",
};

/** 枠から設定だけを取り出す。 */
export const frameSettingsOf = ({ name, color, columns, sort }: FrameSettings): FrameSettings => ({
  name,
  color,
  columns,
  sort,
});

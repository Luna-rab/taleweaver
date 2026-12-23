/** 「カードを追加」のパネルに並べるカードの大きさ。 */
export const TILE_SIZES = ["large", "medium", "small"] as const;
export type TileSize = (typeof TILE_SIZES)[number];

/** タイル 1 枚の幅（px）。パネルの最小の幅（336px）に、large は 1 列、medium は 2 列、small は 3 列がちょうど並ぶ。 */
const TILE_WIDTHS: Readonly<Record<TileSize, number>> = { large: 316, medium: 156, small: 103 };

/** タイルの下に出すカードの名前の字の大きさ。 */
export const TILE_NAME_TEXT: Readonly<Record<TileSize, string>> = {
  large: "text-base",
  medium: "text-sm",
  small: "text-xs",
};

/** タイルの間（gap-1）。 */
const GAP = 4;

/** 幅 width（px）に並ぶタイルの列の数。1 列より減らさない。 */
export const tileColumns = (width: number, size: TileSize) =>
  Math.max(1, Math.floor((width + GAP) / (TILE_WIDTHS[size] + GAP)));

/** タイルを決まった幅で並べる格子。余った幅は左右に分ける。 */
export const tileGridStyle = (columns: number, size: TileSize) => ({
  gridTemplateColumns: `repeat(${columns}, ${TILE_WIDTHS[size]}px)`,
  justifyContent: "center",
});

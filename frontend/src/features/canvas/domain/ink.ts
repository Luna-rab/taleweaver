/** ペンの線とテキストに付けられる色。決めた中から選ばせ、白い卓の上でどの色も読めるようにする。 */
export const INK_COLORS = ["black", "red", "orange", "green", "blue", "violet"] as const;
export type InkColor = (typeof INK_COLORS)[number];

/** 色を持たない線とテキスト・知らない色の線とテキストを描く色。 */
export const DEFAULT_INK: InkColor = "black";

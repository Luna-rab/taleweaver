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

/** 新しく作った枠と、色を持たない枠の色。 */
export const DEFAULT_FRAME_COLOR: FrameColor = "gray";

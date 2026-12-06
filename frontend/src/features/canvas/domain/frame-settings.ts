import type { FrameColor } from "@/features/canvas/domain/frame-color";
import type { FrameSort } from "@/features/canvas/domain/frame-sort";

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
 * 新しく作る枠の設定。名前以外は、その設定を持つ前に書いた枠を読むときにも、この値とみなす。
 * 横の枚数は、中のものが増えたら枠を下に伸ばす数。
 */
export const DEFAULT_FRAME_SETTINGS: FrameSettings = {
  name: "フレーム",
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

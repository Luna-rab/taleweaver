import { DEFAULT_INK, type InkColor } from "@/features/canvas/domain/ink";

/**
 * テキストごとに持つ中身と見た目。Yjs のドキュメントには、欄ごとに分けて持つ。2 人が同時に別の欄を変えても
 * 両方残すため（frontend/docs/board.md）。枠の設定（FrameSettings）と欄の名前が重ならないようにする。
 * 変更（ObjectPatch）は枠の設定とテキストの設定を同じ形で運ぶので、重なると種類を取り違えて書くため。
 */
export type TextSettings = {
  readonly text: string;
  /** 折り返す幅。null なら折り返さず、中身に合わせて広がる。 */
  readonly width: number | null;
  /** 文字の大きさ（キャンバスの上の px）。 */
  readonly fontSize: number;
  readonly ink: InkColor;
};

/** 新しく置くテキストの、中身以外の設定。 */
export const DEFAULT_TEXT_STYLE = {
  width: null,
  fontSize: 24,
  ink: DEFAULT_INK,
} as const satisfies Omit<TextSettings, "text">;

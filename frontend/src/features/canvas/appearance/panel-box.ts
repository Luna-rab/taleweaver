// ボードに浮かせるパネルの位置と大きさの計算。長さはすべて px で、パネルを動かせる範囲（area）の中で測る。

export type Size = { readonly width: number; readonly height: number };

/**
 * 利用者が決めた位置と大きさ。右端からの距離で持つのは、画面の幅が変わってもパネルを右に付けておくため。
 * height が null なら、下の端まで伸ばす。
 */
export type PanelBox = {
  readonly right: number;
  readonly top: number;
  readonly width: number;
  readonly height: number | null;
};

/** 描く位置と大きさ。 */
type PlacedBox = PanelBox & { readonly height: number };

/** パネルが取れる大きさの限り。 */
export type PanelLimits = {
  /** パネルを動かせる範囲の大きさ。 */
  readonly area: Size;
  readonly minSize: Size;
};

/** つかんだ縁。角は 2 つの縁を持つ。 */
export type Edge = "top" | "right" | "bottom" | "left";

/** 使う側が決めないときの、パネルの最小の大きさ。 */
export const DEFAULT_MIN_SIZE: Size = { width: 280, height: 240 };

/** パネルと画面の端の間に必ず空ける幅。 */
const MARGIN = 8;
/** 下の端まで伸ばすパネルの、下に空ける高さ。 */
const BOTTOM_GAP = 16;
/** 下の中央にある道具のトレイ（drawing-toolbar.tsx）。高さは、トレイの 40 に、下のすき間の 8 と、パネルとの間の 16 を足したもの。 */
const TRAY: Size = { width: 356, height: 64 };

/** min が max を超えるとき（画面がパネルの最小より小さい）は min にする。 */
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/**
 * 利用者が決めた位置と大きさを、今の画面に収める。
 * 下にはみ出す分は、上へ押し戻さずに高さを縮める。高さいっぱいのパネルも下へ動かせるようにするため。
 * 下の端まで伸ばすパネルは、道具のトレイの上に来るときだけ、トレイの手前で止める。
 */
export function placeBox(box: PanelBox, { area, minSize }: PanelLimits): PlacedBox {
  const width = clamp(box.width, minSize.width, area.width - 2 * MARGIN);
  const right = clamp(box.right, MARGIN, area.width - MARGIN - width);
  const top = clamp(box.top, MARGIN, area.height - MARGIN - minSize.height);
  const fromCenter = Math.abs(area.width / 2 - right - width / 2);
  const overTray = fromCenter < (width + TRAY.width) / 2;
  const height =
    box.height === null
      ? Math.max(minSize.height, area.height - top - (overTray ? TRAY.height : BOTTOM_GAP))
      : clamp(box.height, minSize.height, area.height - MARGIN - top);
  return { right, top, width, height };
}

/** つかむ前の box を (dx, dy) だけ動かす。大きさは、画面に収めるために縮めていても、決めた値を残す。 */
export function moveBox(box: PanelBox, limits: PanelLimits, dx: number, dy: number): PanelBox {
  const start = placeBox(box, limits);
  const { right, top } = placeBox({ ...box, right: start.right - dx, top: start.top + dy }, limits);
  return { ...box, right, top };
}

/** つかむ前の box の縁を (dx, dy) だけ動かす。つかんでいない縁は動かさない。 */
export function resizeBox(
  box: PanelBox,
  limits: PanelLimits,
  edges: readonly Edge[],
  dx: number,
  dy: number,
): PanelBox {
  const { area, minSize } = limits;
  const start = placeBox(box, limits);
  const horizontal = (): Pick<PanelBox, "right" | "width"> => {
    if (edges.includes("left")) {
      const width = clamp(start.width - dx, minSize.width, area.width - MARGIN - start.right);
      return { right: start.right, width };
    }
    if (edges.includes("right")) {
      const width = clamp(start.width + dx, minSize.width, start.width + start.right - MARGIN);
      return { right: start.right + start.width - width, width };
    }
    return box;
  };
  const vertical = (): Pick<PanelBox, "top" | "height"> => {
    if (edges.includes("bottom")) {
      const height = clamp(start.height + dy, minSize.height, area.height - MARGIN - start.top);
      return { top: start.top, height };
    }
    if (edges.includes("top")) {
      const height = clamp(start.height - dy, minSize.height, start.height + start.top - MARGIN);
      return { top: start.top + start.height - height, height };
    }
    return box;
  };
  const { right, width } = horizontal();
  const { top, height } = vertical();
  return { right, top, width, height };
}

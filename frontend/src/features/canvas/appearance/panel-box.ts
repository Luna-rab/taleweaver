// 右のパネルの位置と大きさの計算。長さはすべて px で、キャンバスを囲む要素（area）の中で測る。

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
export type PlacedBox = PanelBox & { readonly height: number };

/** つかんだ縁。角は 2 つの縁を持つ。 */
export type Edge = "top" | "right" | "bottom" | "left";

/** 結果の板の横に開く条件の板。over は、横に置く幅がないので結果の板にかぶせる。 */
export type AsideSide = "left" | "right" | "over";

export const DEFAULT_BOX: PanelBox = { right: 16, top: 16, width: 336, height: null };

export const ASIDE_WIDTH = 288;
export const PANEL_GAP = 8;

/** パネルと画面の端の間に必ず空ける幅。 */
const MARGIN = 8;
const MIN_WIDTH = 280;
const MIN_HEIGHT = 240;
/** 道具のトレイ（drawing-toolbar.tsx）に重ねないために、下に空ける高さ。トレイの高さ 48 に、すき間の 16 を足す。 */
const TRAY = 64;
/** キャンバスがこれより狭いと、既定の位置と幅のパネルが、中央にある道具のトレイ（幅は約 350）に重なる。 */
const TRAY_CLEAR_WIDTH = 1024;

/** min が max を超えるとき（画面がパネルの最小より小さい）は min にする。 */
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/**
 * 利用者が決めた位置と大きさを、今の画面に収める。
 * 下にはみ出す分は、上へ押し戻さずに高さを縮める。高さいっぱいのパネルも下へ動かせるようにするため。
 */
export function placeBox(box: PanelBox, area: Size): PlacedBox {
  const width = clamp(box.width, MIN_WIDTH, area.width - 2 * MARGIN);
  const right = clamp(box.right, MARGIN, area.width - MARGIN - width);
  const top = clamp(box.top, MARGIN, area.height - MARGIN - MIN_HEIGHT);
  const bottom = area.width < TRAY_CLEAR_WIDTH ? TRAY : DEFAULT_BOX.top;
  const height =
    box.height === null
      ? Math.max(MIN_HEIGHT, area.height - bottom - top)
      : clamp(box.height, MIN_HEIGHT, area.height - MARGIN - top);
  return { right, top, width, height };
}

/** つかむ前の box を (dx, dy) だけ動かす。大きさは、画面に収めるために縮めていても、決めた値を残す。 */
export function moveBox(box: PanelBox, area: Size, dx: number, dy: number): PanelBox {
  const start = placeBox(box, area);
  const { right, top } = placeBox({ ...box, right: start.right - dx, top: start.top + dy }, area);
  return { ...box, right, top };
}

/** つかむ前の box の縁を (dx, dy) だけ動かす。つかんでいない縁は動かさない。 */
export function resizeBox(
  box: PanelBox,
  area: Size,
  edges: readonly Edge[],
  dx: number,
  dy: number,
): PanelBox {
  const start = placeBox(box, area);
  const horizontal = (): Pick<PanelBox, "right" | "width"> => {
    if (edges.includes("left")) {
      const width = clamp(start.width - dx, MIN_WIDTH, area.width - MARGIN - start.right);
      return { right: start.right, width };
    }
    if (edges.includes("right")) {
      const width = clamp(start.width + dx, MIN_WIDTH, start.width + start.right - MARGIN);
      return { right: start.right + start.width - width, width };
    }
    return box;
  };
  const vertical = (): Pick<PanelBox, "top" | "height"> => {
    if (edges.includes("bottom")) {
      const height = clamp(start.height + dy, MIN_HEIGHT, area.height - MARGIN - start.top);
      return { top: start.top, height };
    }
    if (edges.includes("top")) {
      const height = clamp(start.height - dy, MIN_HEIGHT, start.height + start.top - MARGIN);
      return { top: start.top + start.height - height, height };
    }
    return box;
  };
  const { right, width } = horizontal();
  const { top, height } = vertical();
  return { right, top, width, height };
}

/** 条件の板を開く側。左を優先し、入らなければ右、どちらにも入らなければかぶせる。 */
export function asideSide(placed: PlacedBox, area: Size): AsideSide {
  const needed = ASIDE_WIDTH + PANEL_GAP + MARGIN;
  if (area.width - placed.right - placed.width >= needed) return "left";
  if (placed.right >= needed) return "right";
  return "over";
}

/** 横に開いた条件の板の高さの上限。結果の板と下をそろえるが、下の道具のトレイには重ねない。 */
export const asideMaxHeight = (placed: PlacedBox, area: Size) =>
  clamp(placed.height, MIN_HEIGHT, area.height - TRAY - placed.top);

type Span = { readonly left: number; readonly right: number };

/**
 * パネルに隠れていない範囲の中央の x。パネルの左と右のうち、広い方の中央にする。
 * パネルがほとんどを覆うときは、端に寄せずに全体の中央にする。
 */
export function clearCenterX(area: Span, covered: Span): number {
  const spans = [
    { left: area.left, right: covered.left },
    { left: covered.right, right: area.right },
  ].toSorted((a, b) => b.right - b.left - (a.right - a.left));
  const widest = spans[0]!;
  const width = area.right - area.left;
  const { left, right } = widest.right - widest.left > width / 4 ? widest : area;
  return (left + right) / 2;
}

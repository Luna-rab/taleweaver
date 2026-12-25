import { getStroke } from "perfect-freehand";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { StrokePoint } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * 線の明るい縁。ボードの地と同じ色にし、カードの外では見えないようにする。
 * テキスト（text-look の textBlock）と同じく、絵の色が強いカードの上でも線が見えるように付ける。
 * 縁は、どの線よりも下に、線とは別に描く。線と一緒に描くと、文字のように交わる線で、後の線の縁が前の線を切るため。
 * ドラッグしている間だけは、線と一緒に縁もほかの線の上に持ち上げる。
 */
export const strokeHalo = "fill-none stroke-canvas stroke-5 [stroke-linejoin:round]";

const average = (a: number, b: number) => (a + b) / 2;

/**
 * 点の列を、太さが変わる線の輪郭にして、SVG の path の d を返す。
 * 強さを持たない点（マウスと指で描いた線）は、速く動かしたところを細くして、強さの代わりにする。
 * 輪郭の点を 2 次ベジェで結び、角張らないようにする（perfect-freehand の README の書き方）。
 */
export function strokePath(points: readonly StrokePoint[], width: number): string {
  const pressed = points.length > 0 && points.every((p) => p.length === 3);
  const outline = getStroke(
    points.map((p) => [...p]),
    { size: width, thinning: 0.6, smoothing: 0.5, streamline: 0.4, simulatePressure: !pressed },
  );
  if (outline.length < 4) return "";
  const [first, second, third] = outline;
  const start = `M${first[0]},${first[1]} Q${second[0]},${second[1]} ${average(second[0], third[0])},${average(second[1], third[1])} T`;
  const rest = outline
    .slice(2, -1)
    .map((p, i) => {
      const next = outline[i + 3];
      return `${average(p[0], next[0])},${average(p[1], next[1])}`;
    })
    .join(" ");
  return `${start}${rest} Z`;
}

// 線の id ごとの輪郭。ドキュメントが変わるたびに読み直すので、どの線も points は毎回新しい配列になり、
// 描くたびに輪郭を作り直してしまう。線は描いた後に形を変えないので、id で使い回す
const outlines = new Map<CanvasObjectId, string>();

/** 置いた線の輪郭。同じ線は 1 回だけ作る。 */
export function placedStrokePath(
  id: CanvasObjectId,
  points: readonly StrokePoint[],
  width: number,
): string {
  const cached = outlines.get(id);
  if (cached !== undefined) return cached;
  const d = strokePath(points, width);
  outlines.set(id, d);
  return d;
}

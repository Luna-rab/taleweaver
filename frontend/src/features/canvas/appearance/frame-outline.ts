import type { Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";

/** 枠の線の太さ。 */
export const FRAME_LINE_WIDTH = 4;

/** 揺らした後につなぐ点の間隔。揺れの波より十分に細かくする。 */
const STEP = 12;

/** 角の丸み。手で描いたように見せるため、角ごとに変える。左上から時計回り。 */
const CORNERS = [
  { rx: 22, ry: 32 },
  { rx: 32, ry: 20 },
  { rx: 18, ry: 36 },
  { rx: 36, ry: 22 },
] as const;

/**
 * 点を、手でまっすぐ引こうとした線くらいに、ゆったりずらす。周期の違う波を重ね、繰り返しに見えないようにする。
 * ずれは位置だけで決めるので、枠の大きさが変わっても、左上の線の形は変わらない。
 */
const wobble = ({ x, y }: Position): Position => ({
  x: x + 0.6 * Math.sin(y / 37 + x / 61) + 0.25 * Math.sin(y / 15 + 2),
  y: y + 0.6 * Math.sin(x / 41 + y / 59 + 1) + 0.25 * Math.sin(x / 17),
});

/** from から to まで、to を除いて等間隔に並べた点。 */
const line = (from: Position, to: Position): Position[] => {
  const count = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / STEP));
  return Array.from({ length: count }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / count,
    y: from.y + ((to.y - from.y) * i) / count,
  }));
};

/** 楕円の 4 分の 1。start の角度（度。右が 0）から時計回りに、終わりの点を除いて 15 度ごとに並べる。 */
const corner = (center: Position, { rx, ry }: { rx: number; ry: number }, start: number) =>
  [0, 15, 30, 45, 60, 75].map((turn): Position => {
    const radians = ((start + turn) * Math.PI) / 180;
    return { x: center.x + rx * Math.cos(radians), y: center.y + ry * Math.sin(radians) };
  });

const middle = (a: Position, b: Position) => `${(a.x + b.x) / 2},${(a.y + b.y) / 2}`;

/**
 * ホワイトボードにマーカーで囲ったように、少し揺らした枠の線。SVG の path の d を返す。線の中心を通る。
 * SVG のフィルター（feTurbulence）では揺らさない。ブラウザは画面を動かすたびに、枠の全面のノイズを計算し直すので、
 * スマホでは、枠が画面に入っているだけで動きが重くなる。
 */
export function frameOutline({ width, height }: Size): string {
  const inset = FRAME_LINE_WIDTH / 2;
  const right = width - inset;
  const bottom = height - inset;
  const [topLeft, topRight, bottomRight, bottomLeft] = CORNERS;
  const points = [
    ...corner({ x: inset + topLeft.rx, y: inset + topLeft.ry }, topLeft, 180),
    ...line({ x: inset + topLeft.rx, y: inset }, { x: right - topRight.rx, y: inset }),
    ...corner({ x: right - topRight.rx, y: inset + topRight.ry }, topRight, 270),
    ...line({ x: right, y: inset + topRight.ry }, { x: right, y: bottom - bottomRight.ry }),
    ...corner({ x: right - bottomRight.rx, y: bottom - bottomRight.ry }, bottomRight, 0),
    ...line({ x: right - bottomRight.rx, y: bottom }, { x: inset + bottomLeft.rx, y: bottom }),
    ...corner({ x: inset + bottomLeft.rx, y: bottom - bottomLeft.ry }, bottomLeft, 90),
    ...line({ x: inset, y: bottom - bottomLeft.ry }, { x: inset, y: inset + topLeft.ry }),
  ].map(wobble);
  // 点を 2 次ベジェで結び、角張らないようにする
  const curves = points.map(
    (p, i) => `Q${p.x},${p.y} ${middle(p, points[(i + 1) % points.length])}`,
  );
  return `M${middle(points.at(-1)!, points[0])} ${curves.join(" ")} Z`;
}

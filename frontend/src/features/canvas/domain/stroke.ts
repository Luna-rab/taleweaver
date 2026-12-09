import type { Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type { StrokePoint } from "@/features/canvas/domain/raw/raw-canvas";

// ペンで描いた線の形。点の列から囲む四角を決め、消しゴムがなぞった線を探す。

/** 線を描く点。キャンバスの上の位置と、ペンなら押した強さ（0〜1）。 */
export type InputPoint = { readonly x: number; readonly y: number; readonly pressure?: number };

/**
 * 点の列から、線を囲む四角の余白。線は点を中心に太さの分だけ広がるので、太さ分を空ける。
 * 押した強さで太くはならない（太さが上限）ので、半分で足りるが、角の丸みと滑らかにした線のはみ出しに備えて広く取る。
 */
const marginOf = (width: number) => width;

/** 前の点からこれより近い点は捨てる（キャンバスの上の px）。ドキュメントに書く点を減らすため。 */
const MIN_STEP = 1;

const round = (value: number, digits: number) => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

/**
 * 描いた点の列を、ドキュメントに書く形にする。囲む四角の左上（余白込み）を position にし、点はそこからのずれにする。
 * 近すぎる点を捨て、位置は小数 1 桁・強さは小数 2 桁に丸める。点の列は 1 つの欄に書くので、小さく保つ。
 * 点が 1 つもなければ null。
 */
export function strokeFrom(
  input: readonly InputPoint[],
  width: number,
): { readonly position: Position; readonly points: StrokePoint[] } | null {
  // 直前に残した点と比べる。直前に届いた点と比べると、ゆっくり描いた線（どの間隔も MIN_STEP 未満）の点が全部捨てられる
  const thinned = input.reduce<readonly InputPoint[]>((kept, p) => {
    const prev = kept.at(-1);
    return prev === undefined || Math.hypot(p.x - prev.x, p.y - prev.y) >= MIN_STEP
      ? [...kept, p]
      : kept;
  }, []);
  // 描き終えた点は、近くても残す。線が離した位置より手前で終わらないようにするため
  const end = input.at(-1);
  const kept = end === undefined || thinned.at(-1) === end ? thinned : [...thinned, end];
  if (kept.length === 0) return null;
  const margin = marginOf(width);
  const position = {
    x: round(Math.min(...kept.map((p) => p.x)) - margin, 1),
    y: round(Math.min(...kept.map((p) => p.y)) - margin, 1),
  };
  return {
    position,
    points: kept.map((p): StrokePoint => {
      const at = [round(p.x - position.x, 1), round(p.y - position.y, 1)] as const;
      return p.pressure === undefined ? at : [...at, round(p.pressure, 2)];
    }),
  };
}

/** 線を囲む四角の大きさ。position からの点のずれに、右下の余白を足す。 */
export function strokeSize(points: readonly StrokePoint[], width: number): Size {
  const margin = marginOf(width);
  return {
    width: Math.max(0, ...points.map(([x]) => x)) + margin,
    height: Math.max(0, ...points.map(([, y]) => y)) + margin,
  };
}

/** 線分 a–b と点 p の距離。 */
function pointToSegment(p: Position, a: Position, b: Position): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

const cross = (o: Position, a: Position, b: Position) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** 線分 a–b と c–d の距離。交わっていれば 0。 */
function segmentToSegment(a: Position, b: Position, c: Position, d: Position): number {
  const crosses = cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  if (crosses) return 0;
  return Math.min(
    pointToSegment(a, c, d),
    pointToSegment(b, c, d),
    pointToSegment(c, a, b),
    pointToSegment(d, a, b),
  );
}

/**
 * 消しゴムが from から to へ動いたとき、太さ radius の消しゴムが触れる線か。
 * 動いた道のり全体で見る。マウスを速く動かすと、届く位置の間が空き、その間の線を消し漏らすため。
 */
export function erases(
  stroke: {
    readonly position: Position;
    readonly points: readonly StrokePoint[];
    readonly width: number;
    readonly size: Size;
  },
  from: Position,
  to: Position,
  radius: number,
): boolean {
  // 囲む四角に届かない線は、点を調べずに外す。消しゴムを動かすたびに、キャンバスのすべての線を調べるため
  const { position, size } = stroke;
  if (
    Math.max(from.x, to.x) + radius < position.x ||
    Math.min(from.x, to.x) - radius > position.x + size.width ||
    Math.max(from.y, to.y) + radius < position.y ||
    Math.min(from.y, to.y) - radius > position.y + size.height
  )
    return false;
  const reach = radius + stroke.width / 2;
  const at = (point: StrokePoint): Position => ({
    x: stroke.position.x + point[0],
    y: stroke.position.y + point[1],
  });
  const points = stroke.points.map(at);
  if (points.length === 1) return pointToSegment(points[0]!, from, to) <= reach;
  return points.slice(1).some((p, i) => segmentToSegment(from, to, points[i]!, p) <= reach);
}

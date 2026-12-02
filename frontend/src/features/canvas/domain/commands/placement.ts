import type { Position } from "@/features/canvas/domain/position";

/** 置き場所を決めるのに使う、位置を持つもの。id を振る前の貼り付けるものも渡せるよう、位置だけを求める。 */
type Placed = { readonly position: Position };

/** 既存のものと重なったときに、右下にずらす幅。 */
const STEP = 24;

/** まとまりを、並びを保ったまま、全体の左上が at に来るよう動かす。 */
export function alignTopLeft<O extends Placed>(objects: readonly O[], at: Position): O[] {
  const left = Math.min(...objects.map((o) => o.position.x));
  const top = Math.min(...objects.map((o) => o.position.y));
  return shift(objects, { x: at.x - left, y: at.y - top });
}

/**
 * 置くもののまとまりを、どれかが既存のものとぴったり同じ位置にある間、右下に STEP ずつずらす。
 * ぴったり重ねると、置いたことが見えないため。続けて置いたもの・貼り付けたものは STEP 刻みでずれていく。
 * 位置が少しでも違う重なり（手で動かしたもの）は、見れば分かるので許す。
 */
export function avoidOverlap<O extends Placed>(
  objects: readonly O[],
  existing: readonly Placed[],
): O[] {
  const taken = new Set(existing.map((o) => key(o.position)));
  const from = (step: number): O[] => {
    const moved = shift(objects, { x: step * STEP, y: step * STEP });
    return moved.some((o) => taken.has(key(o.position))) ? from(step + 1) : moved;
  };
  return from(0);
}

function shift<O extends Placed>(objects: readonly O[], by: Position): O[] {
  return objects.map((o) => ({
    ...o,
    position: { x: o.position.x + by.x, y: o.position.y + by.y },
  }));
}

const key = (p: Position) => `${p.x},${p.y}`;

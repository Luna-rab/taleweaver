type Span = { readonly left: number; readonly right: number };

/**
 * パネル（covered）に隠れていない範囲の中央の x。パネルのすき間が複数あれば、いちばん広いすき間の中央にする。
 * パネルがほとんどを覆うときは、狭いすき間に寄せずに全体の中央にする。
 */
export function clearCenterX(area: Span, covered: readonly Span[]): number {
  const gaps = [area.left, ...covered.map((c) => c.right)]
    .filter((left) => !covered.some((c) => c.left <= left && left < c.right))
    .map((left) => ({
      left,
      right: Math.min(area.right, ...covered.map((c) => c.left).filter((x) => x >= left)),
    }));
  const wideEnough = gaps
    .filter((gap) => gap.right - gap.left > (area.right - area.left) / 4)
    .toSorted((a, b) => b.right - b.left - (a.right - a.left));
  const { left, right } = wideEnough[0] ?? area;
  return (left + right) / 2;
}

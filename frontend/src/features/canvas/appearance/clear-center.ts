/** 横か縦の、どちらか 1 方向の範囲。 */
type Span = { readonly start: number; readonly end: number };
type Horizontal = { readonly left: number; readonly right: number };
type Rect = Horizontal & { readonly top: number; readonly bottom: number };

/**
 * パネル（covered）に隠れていない範囲の中央の x。パネルのすき間が複数あれば、いちばん広いすき間の中央にする。
 */
export const clearCenterX = (area: Horizontal, covered: readonly Horizontal[]): number =>
  clearCenter(horizontal(area), covered.map(horizontal));

/** 下から出たシート（covered のうち、横幅いっぱいに広がるもの）に隠れていない範囲の中央の y。 */
export const clearCenterY = (area: Rect, covered: readonly Rect[]): number =>
  clearCenter(
    vertical(area),
    covered.filter((c) => c.left <= area.left && c.right >= area.right).map(vertical),
  );

const horizontal = ({ left, right }: Horizontal): Span => ({ start: left, end: right });
const vertical = ({ top, bottom }: Rect): Span => ({ start: top, end: bottom });

/** いちばん広いすき間の中央。covered がほとんどを覆うときは、狭いすき間に寄せずに全体の中央にする。 */
function clearCenter(area: Span, covered: readonly Span[]): number {
  const gaps = [area.start, ...covered.map((c) => c.end)]
    .filter((start) => !covered.some((c) => c.start <= start && start < c.end))
    .map((start) => ({
      start,
      end: Math.min(area.end, ...covered.map((c) => c.start).filter((x) => x >= start)),
    }));
  const wideEnough = gaps
    .filter((gap) => gap.end - gap.start > (area.end - area.start) / 4)
    .toSorted((a, b) => b.end - b.start - (a.end - a.start));
  const { start, end } = wideEnough[0] ?? area;
  return (start + end) / 2;
}

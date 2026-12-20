import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

/** 手前のカードの後ろに重ねるカードの置き方。rotate は時計回りの角度（度）、x は右へのずれ（px）。 */
type Tilt = { readonly rotate: number; readonly x: number };

/**
 * 後ろのカード 1 枚ずつに割り当てる傾きの範囲。どの 2 枚も同じ傾きに見えないよう、範囲を離す。
 * 時計回りは、右下の角が下がって枚数の札にかかるので 2.5 度まで。反時計回りは、右上の角が上がって、枠の中で
 * 上の段にある札にかかるので 6.5 度まで。
 */
const RANGES = [
  { from: 1.5, to: 2.5 },
  { from: -4, to: -1.5 },
  { from: -6.5, to: -5 },
] as const;

/** x のずれの上限。枠の中で隣のカードとの間に収まる大きさにする。 */
const MAX_SHIFT = 4;

/**
 * 手前のカードの後ろに重ねるカードの置き方を、手前に近い順に返す。
 * 卓に無造作に重ねたように見せるため、傾きとずれをカードごとにばらつかせる。描き直しても、ほかの人の画面でも
 * 同じに見え、枚数を変えても前からあるカードが動かないよう、乱数ではなく id から決める。
 */
export function cardTilts(id: CanvasObjectId): readonly Tilt[] {
  return RANGES.map((range, i) => ({ range, key: `${id}:${i}` }))
    .toSorted((a, b) => scatter(`${a.key}:order`) - scatter(`${b.key}:order`))
    .map(({ range, key }) => ({
      rotate: range.from + (range.to - range.from) * scatter(`${key}:rotate`),
      x: MAX_SHIFT * (2 * scatter(`${key}:x`) - 1),
    }));
}

/** 文字列から決まる、ばらけた 0 以上 1 未満の数。FNV-1a の後に、末尾だけ違う文字列でも離れた値になるよう混ぜる。 */
function scatter(text: string): number {
  const hash = [...text].reduce(
    (h, char) => Math.imul(h ^ char.charCodeAt(0), 0x01000193),
    0x811c9dc5,
  );
  const mixed = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 2 ** 32;
}

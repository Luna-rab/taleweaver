import type { Position } from "@/features/canvas/domain/position";

// カードの大きさと、束の中のカード・枠の中のものの並べ方。描く形に読み替えるときと、書く値を決めるときの両方が使う。

/** カードの画像は 500×700 で届き、キャンバスでは 0.3 倍で描く。 */
export const CARD_WIDTH = 150;
export const CARD_HEIGHT = 210;

/** 束の中で、上のカードを下にずらす幅。下のカードの上端にある名前の帯が見える高さにする。 */
export const PILE_STEP = 22;

/** count 枚のカードが入った束の大きさ。1 枚ならカードの大きさ。 */
export const pileSize = (count: number) => ({
  width: CARD_WIDTH,
  height: CARD_HEIGHT + (count - 1) * PILE_STEP,
});

/** 描く大きさ。 */
export type Size = { readonly width: number; readonly height: number };

/** 枠の 1 行に並べる数。並べる数を決めておき、中のものが増えたら枠を下に伸ばす。 */
export const FRAME_COLUMNS = 6;
/** 枠の上の、名前と枚数を出し、つかんで動かすところの高さ。枠の上の線は、この高さの真ん中を通る。 */
export const FRAME_HEADER = 32;
/** 枠の縁と中のものの間、中のもの同士の間。 */
export const FRAME_GAP = 16;

/**
 * 枠の中のものを、枠が at にあるときに並べる位置と、枠の大きさ。members は並ぶ順。
 * 左から FRAME_COLUMNS 個ずつ並べ、行の高さはその行でいちばん高いもの（束）に合わせる。
 * 空の枠は、カード 1 枚分の場所を空けて描く。
 */
export function frameLayout<M>(
  members: readonly { readonly member: M; readonly size: Size }[],
  at: Position,
): { readonly cells: { readonly member: M; readonly position: Position }[]; readonly size: Size } {
  const rows = Array.from({ length: Math.ceil(members.length / FRAME_COLUMNS) }, (_, r) =>
    members.slice(r * FRAME_COLUMNS, (r + 1) * FRAME_COLUMNS),
  );
  const heights = rows.map((row) => Math.max(...row.map((m) => m.size.height)));
  const top = (r: number) =>
    at.y +
    FRAME_HEADER +
    FRAME_GAP +
    heights.slice(0, r).reduce((sum, h) => sum + h + FRAME_GAP, 0);
  const columns = Math.max(1, Math.min(members.length, FRAME_COLUMNS));
  const contentHeight =
    rows.length === 0
      ? CARD_HEIGHT
      : heights.reduce((sum, h) => sum + h, 0) + (rows.length - 1) * FRAME_GAP;
  return {
    cells: rows.flatMap((row, r) =>
      row.map(({ member }, c) => ({
        member,
        position: { x: at.x + FRAME_GAP + c * (CARD_WIDTH + FRAME_GAP), y: top(r) },
      })),
    ),
    size: {
      width: columns * CARD_WIDTH + (columns + 1) * FRAME_GAP,
      height: FRAME_HEADER + contentHeight + 2 * FRAME_GAP,
    },
  };
}

/** 束の中のカードを、束が at にあるときに描く位置。cards は下から上の順。 */
export function memberPositions<C>(
  cards: readonly C[],
  at: Position,
): { readonly card: C; readonly position: Position }[] {
  return cards.map((card, i) => ({ card, position: { x: at.x, y: at.y + i * PILE_STEP } }));
}

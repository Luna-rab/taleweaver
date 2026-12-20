import type { Position } from "@/features/canvas/domain/position";

// カードの大きさと、枠の中のカードの並べ方。描く形に読み替えるときと、書く値を決めるときの両方が使う。

/** カードの画像は 500×700 で届き、キャンバスでは 0.3 倍で描く。 */
export const CARD_WIDTH = 150;
export const CARD_HEIGHT = 210;

/** 描く大きさ。 */
export type Size = { readonly width: number; readonly height: number };

export const CARD_SIZE: Size = { width: CARD_WIDTH, height: CARD_HEIGHT };

/** 枠の上の、つかんで動かすところの高さ。名前と枚数の札は上の線に載せ、半分がこの中にかかる。 */
export const FRAME_HEADER = 32;
/**
 * 枠の縁と中のカードの間、中のカード同士の間。上の段のカードの下に出る枚数の札（20px）と、下の段のカードの後ろで
 * 傾けたカードの角（上に 8px）が重ならない広さにする。
 */
export const FRAME_GAP = 28;

/**
 * 枠の中のカードを、枠が at にあるときに並べる位置と、枠の大きさ。members は並ぶ順。
 * 左から columns 個ずつ並べる。columns が null なら 1 行に並べる。
 * 空の枠は、カード 1 枚分の場所を空けて描く。
 */
export function frameLayout<M>(
  members: readonly M[],
  at: Position,
  columns: number | null,
): { readonly cells: { readonly member: M; readonly position: Position }[]; readonly size: Size } {
  const limit = Math.max(1, columns ?? members.length);
  const rowCount = Math.max(1, Math.ceil(members.length / limit));
  const columnCount = Math.max(1, Math.min(members.length, limit));
  return {
    cells: members.map((member, i) => ({
      member,
      position: {
        x: at.x + FRAME_GAP + (i % limit) * (CARD_WIDTH + FRAME_GAP),
        y: at.y + FRAME_HEADER + FRAME_GAP + Math.floor(i / limit) * (CARD_HEIGHT + FRAME_GAP),
      },
    })),
    size: {
      width: FRAME_GAP + columnCount * (CARD_WIDTH + FRAME_GAP),
      height: FRAME_HEADER + FRAME_GAP + rowCount * (CARD_HEIGHT + FRAME_GAP),
    },
  };
}

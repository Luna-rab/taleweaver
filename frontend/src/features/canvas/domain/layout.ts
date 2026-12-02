import type { Position } from "@/features/canvas/domain/position";

// カードの大きさと、束の中のカードの並べ方。描く形に読み替えるときと、書く値を決めるときの両方が使う。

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

/** 束の中のカードを、束が at にあるときに描く位置。cards は下から上の順。 */
export function memberPositions<C>(
  cards: readonly C[],
  at: Position,
): { readonly card: C; readonly position: Position }[] {
  return cards.map((card, i) => ({ card, position: { x: at.x, y: at.y + i * PILE_STEP } }));
}

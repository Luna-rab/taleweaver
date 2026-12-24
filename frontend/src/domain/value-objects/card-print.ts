import type { CardEditionId, CardId } from "@taleweaver/backend/api";

/**
 * どのカードの、どのエディションか。editionId は cardId のカードのもの。
 * エディションからカードを引く API はないので、カードの情報を読めるよう両方を持つ。
 */
export type CardPrint = {
  readonly cardId: CardId;
  readonly editionId: CardEditionId;
};

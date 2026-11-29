import type { Card } from "../aggregates/card/entities/card.js";
import type { CardFaceKeys } from "../aggregates/card/operations.js";
import type { CardId } from "../value-objects/card-id.js";
import type { Slug } from "../value-objects/slug.js";
import type { SourceId } from "../value-objects/source-id.js";

export interface CardRepository {
  findById(id: CardId): Promise<Card | null>;
  findByFrontSourceId(sourceId: SourceId): Promise<Card | null>;
  findByFrontSlug(slug: Slug): Promise<Card | null>;
  /** どれかの sourceId か slug を面に持つカードの id。取り下げたカードとエディションも含む。 */
  findIdsByFaceKeys(keys: CardFaceKeys): Promise<readonly CardId[]>;
  /** 取り下げの判定に使う。取り下げたカードも含む。 */
  listSourceKeys(): Promise<readonly StoredCardKey[]>;
  /**
   * カードを保存し、版を 1 上げる。version が 0 なら新しいカードとして版 1 で追加する。
   * それ以外は保存済みの版が card.version のときだけ書き換え、違えば OptimisticLockError を投げる。
   * 面とエディションの面は (親の id, side)、エディションは id を鍵に書き換え、card にない裁定・参照の行は消す。
   * 面の組は集約が変えさせないので、面の行は消さない。エディションは取り下げても card に残るので消えない。
   */
  save(card: Card): Promise<void>;
}

export type StoredCardKey = {
  readonly id: CardId;
  readonly frontSourceId: SourceId;
  readonly frontSlug: Slug;
  readonly withdrawn: boolean;
};

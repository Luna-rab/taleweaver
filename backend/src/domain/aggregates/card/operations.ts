import type { CardEditionFaceSlug } from "../../value-objects/card-edition-face-slug.js";
import type { CardEditionFaceSourceId } from "../../value-objects/card-edition-face-source-id.js";
import type { CardEditionId } from "../../value-objects/card-edition-id.js";
import type { CardFaceSlug } from "../../value-objects/card-face-slug.js";
import type { CardFaceSourceId } from "../../value-objects/card-face-source-id.js";
import type { CardId } from "../../value-objects/card-id.js";
import type { CardSetId } from "../../value-objects/card-set-id.js";
import type { CardSetSourceId } from "../../value-objects/card-set-source-id.js";
import type { Card } from "./entities/card.js";

/**
 * 面を見分ける値。sourceId と slug は、カードの面ならすべてのカードの面の中で、エディションの面なら
 * すべてのエディションの面の中で、1 つの面だけを指す。
 */
export type FaceKeys<SourceId extends string, Slug extends string> = {
  readonly sourceIds: readonly SourceId[];
  readonly slugs: readonly Slug[];
};

export type CardAndEditionFaceKeys = {
  readonly cardFaces: FaceKeys<CardFaceSourceId, CardFaceSlug>;
  readonly editionFaces: FaceKeys<CardEditionFaceSourceId, CardEditionFaceSlug>;
};

/**
 * Card 集約が判断のために必要とする操作。application が ports の実装から組み立てて渡す。
 * 集約は必要になった分岐でだけ呼ぶ（例: sourceId で見つかれば findByFrontSlug は呼ばない）。
 * どれも業務上の結果だけを返し、DB の障害などは例外で投げる。
 */
export type CardOperations = {
  findById(id: CardId): Promise<Card | null>;
  /** 表の面の sourceId でカードを引く。取り下げたカードも返す。 */
  findByFrontSourceId(sourceId: CardFaceSourceId): Promise<Card | null>;
  /** 表の面の slug でカードを引く。取り下げたカードも返す。 */
  findByFrontSlug(slug: CardFaceSlug): Promise<Card | null>;
  /**
   * その sourceId のカードが、今回の取得に含まれているか。
   * slug で照合したとき、元の sourceId が取得にまだ残っていれば、id の振り直しではないと判断するのに使う。
   */
  isInCurrentFetch(frontSourceId: CardFaceSourceId): Promise<boolean>;
  /**
   * どれかの sourceId か slug を面に持つカードの id。カードの面はカードの面どうし、エディションの面は
   * エディションの面どうしで比べる。取り下げたカードとエディションも含む。
   */
  findCardIdsByFaceKeys(keys: CardAndEditionFaceKeys): Promise<readonly CardId[]>;
  findSetIdBySourceId(sourceId: CardSetSourceId): Promise<CardSetId | null>;
  /** 主キーは保存の前に決める。イベントに id を載せるため。 */
  newCardId(): CardId;
  newCardEditionId(): CardEditionId;
};

/** SyncCard の照合と作成に要る操作。findById は load だけが使う。 */
export type SyncCardOperations = Pick<
  CardOperations,
  | "findByFrontSourceId"
  | "findByFrontSlug"
  | "isInCurrentFetch"
  | "findCardIdsByFaceKeys"
  | "findSetIdBySourceId"
  | "newCardId"
  | "newCardEditionId"
>;

import type { CalendarDate } from "../../domain/value-objects/calendar-date.js";
import type { CardCharacteristics } from "../../domain/value-objects/card-characteristics.js";
import type { CardEditionFaceSourceId } from "../../domain/value-objects/card-edition-face-source-id.js";
import type { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
import type { CardFaceSourceId } from "../../domain/value-objects/card-face-source-id.js";
import type { CardId } from "../../domain/value-objects/card-id.js";
import type { CardSetId } from "../../domain/value-objects/card-set-id.js";
import type { CardSetLanguage } from "../../domain/value-objects/card-set-language.js";
import type { CardSetName } from "../../domain/value-objects/card-set-name.js";
import type { CardSetPrefix } from "../../domain/value-objects/card-set-prefix.js";
import type { Collaborator } from "../../domain/value-objects/collaborator.js";
import type { CollectorNumber } from "../../domain/value-objects/collector-number.js";
import type { FlavorText } from "../../domain/value-objects/flavor-text.js";
import type { Illustrator } from "../../domain/value-objects/illustrator.js";
import type { Legality } from "../../domain/value-objects/legality.js";
import type { Rarity } from "../../domain/value-objects/rarity.js";
import type { ReferenceKind } from "../../domain/value-objects/reference-kind.js";
import type { Ruling } from "../../domain/value-objects/ruling.js";

// API が返すカタログの形。集約の状態ではなく、画面が読む形にした読み取り専用のモデル。
// 集約の repository を通さないのは、一覧で 1 枚ずつ集約を読むと問い合わせがページの件数だけ増えるのと、
// 既定のエディションを選ぶなど、集約に無い形で返すため。

export type CardView = {
  readonly id: CardId;
  readonly front: CardFaceView;
  readonly back: CardFaceView | null;
  readonly legality: Legality;
  readonly rulings: readonly Ruling[];
  readonly references: readonly CardReferenceView[];
  /** 既定のエディション。既定がなければ displayEdition が選んだもの。 */
  readonly defaultEdition: CardEditionView;
  /** 取り下げていないエディションの id を、id の順に並べる。 */
  readonly editionIds: readonly CardEditionId[];
};

/**
 * このカードが生成・参照する別のカード。DB は取得元の slug のまま持ち（docs/card-aggregate.md の「参照」）、
 * 読むときにカードの id に直す。
 */
export type CardReferenceView = {
  readonly kind: ReferenceKind;
  /** 参照先のカード。取り下げたカードも指す。null は参照先のカードがまだない（取得元に無いものも実在する）。 */
  readonly targetCardId: CardId | null;
};

export type CardFaceView = {
  readonly sourceId: CardFaceSourceId;
  readonly characteristics: CardCharacteristics;
};

export type CardEditionView = {
  readonly id: CardEditionId;
  readonly setId: CardSetId;
  readonly collectorNumber: CollectorNumber;
  readonly rarity: Rarity;
  readonly isDefault: boolean;
  readonly front: CardEditionFaceView;
  readonly back: CardEditionFaceView | null;
};

export type CardEditionFaceView = {
  readonly sourceId: CardEditionFaceSourceId;
  readonly illustrator: Illustrator | null;
  readonly collaborators: readonly Collaborator[];
  readonly flavor: FlavorText | null;
  /** null はまだ取得していない。 */
  readonly image: ImageView | null;
};

export type ImageView = {
  /** 画像を配るパス（/images/<storageKey>）。 */
  readonly path: string;
  readonly width: number;
  readonly height: number;
};

export type CardSetView = {
  readonly id: CardSetId;
  readonly prefix: CardSetPrefix;
  readonly name: CardSetName;
  readonly language: CardSetLanguage;
  /** null は発売日が未定。 */
  readonly releaseDate: CalendarDate | null;
};

export type CardPage = {
  readonly items: readonly CardView[];
  /** 条件に合うカードの総数。 */
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
};

type EditionToShow = {
  readonly id: CardEditionId;
  readonly isDefault: boolean;
  readonly withdrawnAt: Date | null;
};

/**
 * カードの defaultEdition に返すエディションを選ぶ。既定のないカードが取得元に実在するので、そのときは
 * 取り下げていないエディションのうち id の最も小さいものを選ぶ。すべて取り下げていれば、取り下げたものから選ぶ。
 * id の順は登録した順とは限らない（同じ同期で作ったエディションは同じミリ秒の UUID v7 になる）が、毎回同じものを選べる。
 * エディションのないカードには undefined を返す。
 */
export function displayEdition<E extends EditionToShow>(editions: readonly E[]): E | undefined {
  // id は重ならないので、等しい場合を返さなくてよい。文字列の順は Postgres の uuid の順と同じ。
  const byId = editions.toSorted((a, b) => (a.id < b.id ? -1 : 1));
  return byId.find((e) => e.isDefault) ?? byId.find((e) => e.withdrawnAt === null) ?? byId[0];
}

/** カタログを読む。どれも 1 つの読み取り専用のトランザクションで読み、途中で同期が書いても混ざらない。 */
export interface CatalogQueries {
  /**
   * 取り下げていないカードを 1 ページ分返す。total は条件に合うカードの数。
   *
   * name がなければ、表の面の名前の順（同じ名前は id の順）に並べる。
   * name があれば、どちらかの面の名前が name に似ているカードだけを返す。似ているとは、名前が name を含む
   * （大文字と小文字は区別しない）か、name と名前の中の語の似かたが閾値以上であること。並べる順は、
   * 名前が name を含むものを先にし、次に似ている順、同じなら表の面の名前の順、同じ名前は id の順。
   */
  listCards(query: {
    readonly limit: number;
    readonly offset: number;
    readonly name?: string;
  }): Promise<CardPage>;
  /** 取り下げたカードも返す。デッキなどが id で参照し続けるため。 */
  findCard(id: CardId): Promise<CardView | null>;
  /** 取り下げたエディションも返す。 */
  findEdition(id: CardEditionId): Promise<CardEditionView | null>;
  /** すべてのセットを発売日の順に返す。発売日が未定のものは最後に置く。 */
  listSets(): Promise<readonly CardSetView[]>;
}

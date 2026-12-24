import type { CalendarDate } from "../../domain/value-objects/calendar-date.js";
import type { CardCharacteristics } from "../../domain/value-objects/card-characteristics.js";
import type { CardClass } from "../../domain/value-objects/card-class.js";
import type { CardCost } from "../../domain/value-objects/card-cost.js";
import type { CardEditionFaceSourceId } from "../../domain/value-objects/card-edition-face-source-id.js";
import type { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
import type { CardFaceSourceId } from "../../domain/value-objects/card-face-source-id.js";
import type { CardId } from "../../domain/value-objects/card-id.js";
import type { CardSetId } from "../../domain/value-objects/card-set-id.js";
import type { CardSetLanguage } from "../../domain/value-objects/card-set-language.js";
import type { CardSetName } from "../../domain/value-objects/card-set-name.js";
import type { CardSetPrefix } from "../../domain/value-objects/card-set-prefix.js";
import type { CardSpeed } from "../../domain/value-objects/card-speed.js";
import type { CardType } from "../../domain/value-objects/card-type.js";
import type { Collaborator } from "../../domain/value-objects/collaborator.js";
import type { CollectorNumber } from "../../domain/value-objects/collector-number.js";
import type { Element } from "../../domain/value-objects/element.js";
import type { FlavorText } from "../../domain/value-objects/flavor-text.js";
import type { Illustrator } from "../../domain/value-objects/illustrator.js";
import type { Legality } from "../../domain/value-objects/legality.js";
import type { Rarity } from "../../domain/value-objects/rarity.js";
import type { ReferenceKind } from "../../domain/value-objects/reference-kind.js";
import type { Ruling } from "../../domain/value-objects/ruling.js";
import type { Subtype } from "../../domain/value-objects/subtype.js";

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
  /** すべてのエディションを、id の順に並べる。ボードなどが id で参照し続けるので、取り下げたものも入れる。 */
  readonly editions: readonly CardEditionView[];
  /**
   * エディションを選んでいないときに見せるもの。取得元が既定の印を付けたエディションの id で、
   * 印のないカードもあるので、そのときは displayEdition が代わりを選ぶ。
   */
  readonly defaultEditionId: CardEditionId;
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
  /** 取得元から消えたか。 */
  readonly withdrawn: boolean;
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

/** 両端を含む範囲。null はその側に限りがない。 */
export type NumberRange = { readonly min: number | null; readonly max: number | null };

/** 外側の配列はすべて、内側の配列はどれか 1 つを満たす。[[ALLY, ITEM], [UNIQUE]] は「ALLY か ITEM で、UNIQUE」。 */
export type AllOfAny<T> = readonly (readonly T[])[];

/**
 * カードを絞る条件。付けた条件をすべて満たすカードだけを返す。
 *
 * 面の条件は、1 つの面がすべて満たすときだけ当たる。表が FIRE の CHAMPION で裏が WIND の ALLY のカードを、
 * FIRE の ALLY として返さないため。エディションの条件も同じく、取り下げていない 1 つのエディションがすべて満たすときだけ当たる。
 *
 * name・text・illustrator は、保存した文と同じく normalizeText に通して渡す。
 */
export type CardFilter = {
  // 面の条件
  /** 名前が似ている。似ているとみなす基準は docs/catalog-search.md。 */
  readonly name?: string;
  /** 効果文（PlainEffectText）が近い。近いとみなす基準は docs/catalog-search.md。 */
  readonly text?: string;
  readonly element?: AllOfAny<Element>;
  readonly class?: AllOfAny<CardClass>;
  readonly type?: AllOfAny<CardType>;
  readonly subtype?: AllOfAny<Subtype>;
  readonly costType?: readonly CardCost["type"][];
  /** 印刷されたコストの値。範囲は X コストとコストのないカードに当たらない。X は "X" で探す。 */
  readonly cost?: NumberRange | "X";
  // 値を持たない面には当たらない。
  readonly level?: NumberRange;
  readonly life?: NumberRange;
  readonly power?: NumberRange;
  readonly durability?: NumberRange;
  readonly speed?: readonly CardSpeed[];
  // エディションの条件
  /** セットの略号のどれか。大文字と小文字は区別しない。 */
  readonly set?: readonly CardSetPrefix[];
  readonly rarity?: readonly Rarity[];
  /** どちらかの面のイラストレーターの名前が含む。大文字と小文字は区別しない。 */
  readonly illustrator?: string;
};

/**
 * カードの一覧の並べ方。どれも表の面で比べる。
 *
 * コストの順は、種類（memory・aria・reserve・コストなし）ごとにまとめ、その中を値の順に並べる。X は同じ種類の数の後ろに置く。
 * costDesc で逆にするのは値の順だけで、種類の順と X の位置は変えない。
 */
export type CardSort = "nameAsc" | "nameDesc" | "costAsc" | "costDesc";

type EditionToShow = {
  readonly id: CardEditionId;
  readonly isDefault: boolean;
  readonly withdrawnAt: Date | null;
};

/**
 * カードの defaultEditionId に返すエディションを選ぶ。既定のないカードが取得元に実在するので、そのときは
 * 取り下げていないエディションのうち id の最も小さいものを選ぶ。すべて取り下げていれば、取り下げたものから選ぶ。
 * id の順は登録した順とは限らない（同じ同期で作ったエディションは同じミリ秒の UUID v7 になる）が、毎回同じものを選べる。
 * エディションのないカードには undefined を返す。
 */
export function displayEdition<E extends EditionToShow>(editions: readonly E[]): E | undefined {
  // id は重ならないので、等しい場合を返さなくてよい。文字列の順は Postgres の uuid の順と同じ。
  const byId = editions.toSorted((a, b) => (a.id < b.id ? -1 : 1));
  return byId.find((e) => e.isDefault) ?? byId.find((e) => e.withdrawnAt === null) ?? byId[0];
}

/**
 * カードを絞る条件のうち、取りうる値がコードに決まっておらず、取り込んだカードで決まるものの値。
 * どの値も、その条件だけで絞れば 1 枚以上のカードに当たる。
 */
export type CardFilterOptions = {
  readonly subtypes: readonly Subtype[];
  /** 大文字・小文字だけが違う名前は、最も多く使われている書き方 1 つにまとめる。 */
  readonly illustrators: readonly Illustrator[];
  readonly rarities: readonly Rarity[];
};

/** カタログを読む。どれも 1 つの読み取り専用のトランザクションで読み、途中で同期が書いても混ざらない。 */
export interface CatalogQueries {
  /**
   * 条件に合う、取り下げていないカードを 1 ページ分返す。total は条件に合うカードの数。
   *
   * sort の順（省けば nameAsc）に並べ、同じものは表の面の名前の順、同じ名前は id の順にする。
   * name があれば sort を使わず、名前が name を含むものを先にし、次に似ている順に並べる。text もあれば、その次に同じように比べる。
   */
  listCards(
    query: CardFilter & {
      readonly sort?: CardSort;
      readonly limit: number;
      readonly offset: number;
    },
  ): Promise<CardPage>;
  /** listCards の条件に使える値を、名前や数の順に返す。セットは listSets で読む。 */
  listCardFilterOptions(): Promise<CardFilterOptions>;
  /** 取り下げたカードも返す。デッキなどが id で参照し続けるため。 */
  findCard(id: CardId): Promise<CardView | null>;
  /** 取り下げたエディションも返す。 */
  findEdition(id: CardEditionId): Promise<CardEditionView | null>;
  /** すべてのセットを発売日の順に返す。発売日が未定のものは最後に置く。 */
  listSets(): Promise<readonly CardSetView[]>;
}

import type { CardCharacteristics } from "@/domain/value-objects/card-characteristics";
import type { CardId } from "@/domain/value-objects/card-id";

// キャンバスの規則（枠の並び順など）に使う、カードの情報。正本は backend のカードの情報で、Yjs のドキュメントには
// 写さず、読み替えるときと書く変更を決めるときに引数で渡す。画像など表示にだけ使う情報は、表示するコンポーネントが
// cardId から読む。

/** 規則に使う、カード 1 枚の情報。表の面の特性。 */
export type CatalogCard = CardCharacteristics;

/**
 * キャンバスに置いたカードの情報。カタログにないカード（取得元から消えたカードなど）は入っていない。
 * 読み込み中のカードはない。読み終えるまでキャンバスを描かないため（use-card-catalog）。
 */
export type CardCatalog = ReadonlyMap<CardId, CatalogCard>;

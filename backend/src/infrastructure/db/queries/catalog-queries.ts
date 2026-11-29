import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";

import type {
  CardEditionFaceView,
  CardEditionView,
  CardPage,
  CardSetView,
  CardView,
  CatalogQueries,
} from "../../../application/queries/catalog-queries.js";
import type { CalendarDate } from "../../../domain/value-objects/calendar-date.js";
import type { CardEditionFaceSourceId } from "../../../domain/value-objects/card-edition-face-source-id.js";
import type { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import type { CardFaceSourceId } from "../../../domain/value-objects/card-face-source-id.js";
import type { CardId } from "../../../domain/value-objects/card-id.js";
import type { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import type { CardSetLanguage } from "../../../domain/value-objects/card-set-language.js";
import type { CardSetName } from "../../../domain/value-objects/card-set-name.js";
import type { CardSetPrefix } from "../../../domain/value-objects/card-set-prefix.js";
import type { Collaborator } from "../../../domain/value-objects/collaborator.js";
import type { CollectorNumber } from "../../../domain/value-objects/collector-number.js";
import type { FlavorText } from "../../../domain/value-objects/flavor-text.js";
import type { Illustrator } from "../../../domain/value-objects/illustrator.js";
import type { Legality } from "../../../domain/value-objects/legality.js";
import type { Rarity } from "../../../domain/value-objects/rarity.js";
import type { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import type { StorageKey } from "../../../domain/value-objects/storage-key.js";
import { imagePath } from "../../storage/storage-key.js";
import type { Database, Tx } from "../client.js";
import { toCharacteristics, toRuling } from "../repositories/card-rows.js";
import {
  cardEditionFaces,
  cardEditions,
  cardFaces,
  cardReferences,
  cardRulings,
  cardSets,
  cards,
  images,
} from "../schema.js";

type FaceRow = typeof cardFaces.$inferSelect;
type EditionRow = typeof cardEditions.$inferSelect;
type EditionFaceRow = {
  readonly face: typeof cardEditionFaces.$inferSelect;
  readonly image: typeof images.$inferSelect | null;
};

/** 読み取り専用のトランザクションでカタログを読む。DB の値は保存する前に集約が確かめているので、型だけを付ける。 */
export class DrizzleCatalogQueries implements CatalogQueries {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async listCards({ limit, offset }: { limit: number; offset: number }): Promise<CardPage> {
    return await this.#read(async (tx) => {
      const active = isNull(cards.withdrawnAt);
      const [{ total }] = await tx.select({ total: count() }).from(cards).where(active);
      const page = await tx
        .select({ id: cards.id })
        .from(cards)
        .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")))
        .where(active)
        .orderBy(asc(cardFaces.name), asc(cards.id))
        .limit(limit)
        .offset(offset);
      const items = await this.#cardViews(
        tx,
        page.map((r) => r.id as CardId),
      );
      return { items, total, limit, offset };
    });
  }

  async findCard(id: CardId): Promise<CardView | null> {
    return await this.#read(async (tx) => (await this.#cardViews(tx, [id]))[0] ?? null);
  }

  async findEdition(id: CardEditionId): Promise<CardEditionView | null> {
    return await this.#read(async (tx) => {
      const [row] = await tx.select().from(cardEditions).where(eq(cardEditions.id, id));
      if (row === undefined) return null;
      return this.#editionView(row, await editionFaces(tx, [id]));
    });
  }

  async listSets(): Promise<readonly CardSetView[]> {
    const rows = await this.#db
      .select()
      .from(cardSets)
      .orderBy(sql`${cardSets.releaseDate} asc nulls last`, asc(cardSets.id));
    return rows.map((r) => ({
      id: r.id as CardSetId,
      prefix: r.prefix as CardSetPrefix,
      name: r.name as CardSetName,
      language: r.language as CardSetLanguage,
      releaseDate: r.releaseDate as CalendarDate | null,
    }));
  }

  /** 1 つのスナップショットで読む。数を数えてからページを読む間に同期が書いても、数とページが食い違わない。 */
  async #read<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return await this.#db.transaction(work, {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    });
  }

  /** ids の順に、カードを組み立てる。行の数に関わらず、問い合わせはカードの数によらない回数で済ませる。 */
  async #cardViews(tx: Tx, ids: readonly CardId[]): Promise<CardView[]> {
    if (ids.length === 0) return [];
    const roots = await tx
      .select()
      .from(cards)
      .where(inArray(cards.id, [...ids]));
    const faces = await tx
      .select()
      .from(cardFaces)
      .where(inArray(cardFaces.cardId, [...ids]));
    const rulings = await tx
      .select()
      .from(cardRulings)
      .where(inArray(cardRulings.cardId, [...ids]))
      .orderBy(asc(cardRulings.position));
    // 参照先は slug で持つので、どちらかの面がその slug のカードに直す。面の slug は表裏を通して一意なので、
    // 1 つの参照に 2 枚は当たらない。
    const references = await tx
      .select({
        fromCardId: cardReferences.fromCardId,
        kind: cardReferences.kind,
        targetCardId: cardFaces.cardId,
      })
      .from(cardReferences)
      .leftJoin(cardFaces, eq(cardFaces.slug, cardReferences.toSlug))
      .where(inArray(cardReferences.fromCardId, [...ids]))
      .orderBy(asc(cardReferences.kind), asc(cardReferences.toSlug));
    const editions = await tx
      .select()
      .from(cardEditions)
      .where(inArray(cardEditions.cardId, [...ids]))
      .orderBy(asc(cardEditions.id));
    const faceRows = await editionFaces(
      tx,
      editions.map((e) => e.id as CardEditionId),
    );

    return roots
      .toSorted((a, b) => ids.indexOf(a.id as CardId) - ids.indexOf(b.id as CardId))
      .map((root) => {
        const own = faces.filter((f) => f.cardId === root.id);
        const back = own.find((f) => f.side === "back");
        const ownEditions = editions.filter((e) => e.cardId === root.id);
        const active = ownEditions.filter((e) => e.withdrawnAt === null);
        // 既定のないカードが取得元に実在する。そのときは id の順で最初のものを返す。
        const chosen = ownEditions.find((e) => e.isDefault) ?? active[0] ?? ownEditions[0]!;
        return {
          id: root.id as CardId,
          front: faceView(own.find((f) => f.side === "front")!),
          back: back === undefined ? null : faceView(back),
          /* v8 ignore next -- @preserve save は legality に必ずオブジェクトを書くので、NULL の行はできない */
          legality: (root.legality ?? {}) as Legality,
          rulings: rulings.filter((r) => r.cardId === root.id).map(toRuling),
          references: references
            .filter((r) => r.fromCardId === root.id)
            .map((r) => ({
              kind: r.kind as ReferenceKind,
              targetCardId: r.targetCardId as CardId | null,
            })),
          defaultEdition: this.#editionView(chosen, faceRows),
          editionIds: active.map((e) => e.id as CardEditionId),
        };
      });
  }

  /** rows から、このエディションの面を拾って組み立てる。 */
  #editionView(edition: EditionRow, rows: readonly EditionFaceRow[]): CardEditionView {
    const own = rows.filter((r) => r.face.editionId === edition.id);
    const back = own.find((r) => r.face.side === "back");
    return {
      id: edition.id as CardEditionId,
      setId: edition.setId as CardSetId,
      collectorNumber: edition.collectorNumber as CollectorNumber,
      rarity: edition.rarity as Rarity,
      isDefault: edition.isDefault,
      front: this.#editionFaceView(own.find((r) => r.face.side === "front")!),
      back: back === undefined ? null : this.#editionFaceView(back),
    };
  }

  #editionFaceView({ face, image }: EditionFaceRow): CardEditionFaceView {
    return {
      sourceId: face.sourceId as CardEditionFaceSourceId,
      illustrator: face.illustrator as Illustrator | null,
      collaborators: face.collaborators as Collaborator[],
      flavor: face.flavor as FlavorText | null,
      image:
        image === null
          ? null
          : {
              path: imagePath(image.storageKey as StorageKey),
              width: image.width,
              height: image.height,
            },
    };
  }
}

function faceView(row: FaceRow) {
  return { sourceId: row.sourceId as CardFaceSourceId, characteristics: toCharacteristics(row) };
}

async function editionFaces(
  tx: Tx,
  editionIds: readonly CardEditionId[],
): Promise<EditionFaceRow[]> {
  return await tx
    .select({ face: cardEditionFaces, image: images })
    .from(cardEditionFaces)
    .leftJoin(images, eq(images.id, cardEditionFaces.imageId))
    .where(inArray(cardEditionFaces.editionId, [...editionIds]));
}

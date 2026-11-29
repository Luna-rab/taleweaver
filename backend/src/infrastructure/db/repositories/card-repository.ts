import { and, asc, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import { union } from "drizzle-orm/pg-core";
import { z } from "zod";

import type { CardEditionFace } from "../../../domain/aggregates/card/entities/card-edition-face.js";
import type { CardEdition } from "../../../domain/aggregates/card/entities/card-edition.js";
import type { CardFace } from "../../../domain/aggregates/card/entities/card-face.js";
import type { Card } from "../../../domain/aggregates/card/entities/card.js";
import type { CardAndEditionFaceKeys } from "../../../domain/aggregates/card/operations.js";
import type { CardRepository, StoredCardKey } from "../../../domain/ports/card-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import type { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { CardFaceSlug } from "../../../domain/value-objects/card-face-slug.js";
import { CardFaceSourceId } from "../../../domain/value-objects/card-face-source-id.js";
import type { CardId } from "../../../domain/value-objects/card-id.js";
import type { Tx } from "../client.js";
import {
  cardFaceRowSchema,
  cardIdRowSchema,
  cardIdSchema,
  cardRowSchema,
  editionFaceRowSchema,
  editionRowSchema,
  referenceRowSchema,
  rulingRowSchema,
  toEdition,
} from "../rows/card.js";
import { parseRow, parseRows, required } from "../rows/corrupt-row.js";
import {
  cardEditionFaces,
  cardEditions,
  cardFaces,
  cardReferences,
  cardRulings,
  cards,
} from "../schema.js";
import { excluded } from "./excluded.js";

// 読んだ値は集約が isDeepStrictEqual で取得元の値と比べるので、エンティティにないキーを足さない。

/** listSourceKeys が選ぶ列。 */
const sourceKeyRowSchema = z
  .object({
    id: cardIdSchema,
    frontSourceId: z.string().transform(CardFaceSourceId),
    frontSlug: z.string().transform(CardFaceSlug),
    withdrawnAt: z.date().nullable(),
  })
  .transform(({ withdrawnAt, ...key }): StoredCardKey => ({
    ...key,
    withdrawn: withdrawnAt !== null,
  }));

export class DrizzleCardRepository implements CardRepository {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findById(id: CardId): Promise<Card | null> {
    return await this.#load(id);
  }

  async findByFrontSourceId(sourceId: CardFaceSourceId): Promise<Card | null> {
    return await this.#loadByFront(eq(cardFaces.sourceId, sourceId));
  }

  async findByFrontSlug(slug: CardFaceSlug): Promise<Card | null> {
    return await this.#loadByFront(eq(cardFaces.slug, slug));
  }

  async findIdsByFaceKeys({
    cardFaces: card,
    editionFaces: edition,
  }: CardAndEditionFaceKeys): Promise<readonly CardId[]> {
    const rows = await union(
      this.#tx
        .select({ id: cardFaces.cardId })
        .from(cardFaces)
        .where(
          or(
            inArray(cardFaces.sourceId, [...card.sourceIds]),
            inArray(cardFaces.slug, [...card.slugs]),
          ),
        ),
      this.#tx
        .select({ id: cardEditions.cardId })
        .from(cardEditionFaces)
        .innerJoin(cardEditions, eq(cardEditions.id, cardEditionFaces.editionId))
        .where(
          or(
            inArray(cardEditionFaces.sourceId, [...edition.sourceIds]),
            inArray(cardEditionFaces.slug, [...edition.slugs]),
          ),
        ),
    );
    return parseRows("card_faces と card_edition_faces", cardIdRowSchema, rows).map((r) => r.id);
  }

  async listSourceKeys(): Promise<readonly StoredCardKey[]> {
    const rows = await this.#tx
      .select({
        id: cards.id,
        frontSourceId: cardFaces.sourceId,
        frontSlug: cardFaces.slug,
        withdrawnAt: cards.withdrawnAt,
      })
      .from(cards)
      .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")));
    return parseRows("cards と card_faces", sourceKeyRowSchema, rows);
  }

  async save(card: Card): Promise<void> {
    await this.#saveRoot(card);
    await this.#saveFaces(card);
    await this.#replaceRulings(card);
    await this.#replaceReferences(card);
    await this.#saveEditions(card);
  }

  async #loadByFront(where: SQL): Promise<Card | null> {
    const [row] = await this.#tx
      .select({ id: cardFaces.cardId })
      .from(cardFaces)
      .where(and(where, eq(cardFaces.side, "front")));
    return row === undefined
      ? null
      : await this.#load(parseRow("card_faces", cardIdRowSchema, row).id);
  }

  async #load(id: CardId): Promise<Card | null> {
    const [rootRow] = await this.#tx.select().from(cards).where(eq(cards.id, id));
    if (rootRow === undefined) return null;
    const root = parseRow("cards", cardRowSchema, rootRow);

    const faces = parseRows(
      "card_faces",
      cardFaceRowSchema,
      await this.#tx.select().from(cardFaces).where(eq(cardFaces.cardId, id)),
    );
    const rulings = parseRows(
      "card_rulings",
      rulingRowSchema,
      await this.#tx
        .select()
        .from(cardRulings)
        .where(eq(cardRulings.cardId, id))
        .orderBy(asc(cardRulings.position)),
    );
    const references = parseRows(
      "card_references",
      referenceRowSchema,
      await this.#tx.select().from(cardReferences).where(eq(cardReferences.fromCardId, id)),
    );
    const editions = parseRows(
      "card_editions",
      editionRowSchema,
      await this.#tx.select().from(cardEditions).where(eq(cardEditions.cardId, id)),
    );
    const editionFaces = parseRows(
      "card_edition_faces",
      editionFaceRowSchema,
      await this.#tx
        .select()
        .from(cardEditionFaces)
        .where(
          inArray(
            cardEditionFaces.editionId,
            editions.map((e) => e.id),
          ),
        ),
    );

    return {
      ...root,
      front: required(
        faces.find((f) => f.side === "front"),
        "card_faces",
        `カード ${id} の表の面`,
      ).face,
      back: faces.find((f) => f.side === "back")?.face ?? null,
      rulings: rulings.map((r) => r.ruling),
      references: references.map((r) => r.reference),
      editions: editions.map((e) => toEdition(e, editionFaces)),
    };
  }

  /** 版 0 は新しいカードとして追加し、それ以外は読んだときの版のときだけ書き換える。どちらも版を 1 上げる。 */
  async #saveRoot(card: Card): Promise<void> {
    const values = { legality: card.legality, withdrawnAt: card.withdrawnAt };
    if (card.version === 0) {
      await this.#tx.insert(cards).values({ id: card.id, version: 1, ...values });
      return;
    }
    const updated = await this.#tx
      .update(cards)
      .set({ ...values, version: sql`${cards.version} + 1` })
      .where(and(eq(cards.id, card.id), eq(cards.version, card.version)))
      .returning({ id: cards.id });
    if (updated.length === 0) throw new OptimisticLockError("カード", card.id, card.version);
  }

  async #saveFaces(card: Card): Promise<void> {
    const rows = [
      faceRow(card.id, "front", card.front),
      ...(card.back === null ? [] : [faceRow(card.id, "back", card.back)]),
    ];
    await this.#tx
      .insert(cardFaces)
      .values(rows)
      .onConflictDoUpdate({
        target: [cardFaces.cardId, cardFaces.side],
        set: excluded(cardFaces, rows[0]!),
      });
    // 面の組は集約が変えさせないので、消す面の行はない。
  }

  async #replaceRulings(card: Card): Promise<void> {
    await this.#tx.delete(cardRulings).where(eq(cardRulings.cardId, card.id));
    if (card.rulings.length === 0) return;
    await this.#tx.insert(cardRulings).values(
      card.rulings.map((r, position) => ({
        cardId: card.id,
        position,
        title: r.title,
        addedOn: r.addedOn,
        description: r.description,
      })),
    );
  }

  async #replaceReferences(card: Card): Promise<void> {
    await this.#tx.delete(cardReferences).where(eq(cardReferences.fromCardId, card.id));
    if (card.references.length === 0) return;
    await this.#tx
      .insert(cardReferences)
      .values(
        card.references.map((r) => ({ fromCardId: card.id, toSlug: r.targetSlug, kind: r.kind })),
      );
  }

  /**
   * エディションを id を鍵に書き換える。取り下げたエディションも card に残るので、行は消さない。
   * 既定のエディションはカードに 1 つまでという部分一意索引があるので、既定が別のエディションに移るときに
   * 一時的に 2 つにならないよう、既定でないエディションを先に書く。
   */
  async #saveEditions(card: Card): Promise<void> {
    const rows = card.editions.map((e) => editionRow(card.id, e));
    for (const group of [rows.filter((r) => !r.isDefault), rows.filter((r) => r.isDefault)]) {
      if (group.length === 0) continue;
      await this.#tx
        .insert(cardEditions)
        .values(group)
        .onConflictDoUpdate({ target: cardEditions.id, set: excluded(cardEditions, group[0]!) });
    }

    const faceRows = card.editions.flatMap((e) => [
      editionFaceRow(e.id, "front", e.front),
      ...(e.back === null ? [] : [editionFaceRow(e.id, "back", e.back)]),
    ]);
    await this.#tx
      .insert(cardEditionFaces)
      .values(faceRows)
      .onConflictDoUpdate({
        target: [cardEditionFaces.editionId, cardEditionFaces.side],
        set: excluded(cardEditionFaces, faceRows[0]!),
      });
    // エディションの面の組はカードの面の組とそろい、カードの面の組は変わらないので、消す行はない。
  }
}

function faceRow(cardId: CardId, side: "front" | "back", face: CardFace) {
  const c = face.characteristics;
  return {
    cardId,
    side,
    sourceId: face.sourceId,
    slug: face.slug,
    name: c.name,
    elements: [...c.elements],
    classes: [...c.classes],
    types: [...c.types],
    subtypes: [...c.subtypes],
    costType: c.cost.type,
    costValue: c.cost.type === "none" || c.cost.value === "X" ? null : c.cost.value,
    costIsX: c.cost.type !== "none" && c.cost.value === "X",
    level: c.level,
    life: c.life,
    power: c.power,
    durability: c.durability,
    speed: c.speed,
    effect: c.effect,
    effectRaw: face.effectRaw,
    sourceUpdatedAt: face.sourceUpdatedAt,
  } satisfies typeof cardFaces.$inferInsert;
}

function editionRow(cardId: CardId, edition: CardEdition) {
  return {
    id: edition.id,
    cardId,
    setId: edition.setId,
    collectorNumber: edition.collectorNumber,
    rarity: edition.rarity,
    isDefault: edition.isDefault,
    withdrawnAt: edition.withdrawnAt,
  } satisfies typeof cardEditions.$inferInsert;
}

function editionFaceRow(editionId: CardEditionId, side: "front" | "back", face: CardEditionFace) {
  return {
    editionId,
    side,
    sourceId: face.sourceId,
    slug: face.slug,
    illustrator: face.illustrator,
    collaborators: [...face.collaborators],
    flavor: face.flavor,
    imageSourcePath: face.imageSourcePath,
    imageId: face.imageId,
    sourceUpdatedAt: face.sourceUpdatedAt,
  } satisfies typeof cardEditionFaces.$inferInsert;
}

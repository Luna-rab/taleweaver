import { and, asc, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import {
  type CardEditionFaceView,
  type CardEditionView,
  type CardFaceView,
  type CardPage,
  type CardSetView,
  type CardView,
  type CatalogQueries,
  displayEdition,
} from "../../../application/queries/catalog-queries.js";
import type { CardFace } from "../../../domain/aggregates/card/entities/card-face.js";
import type { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import type { CardId } from "../../../domain/value-objects/card-id.js";
import { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import { imagePath } from "../../storage/storage-key.js";
import type { Database, Tx } from "../client.js";
import { cardSetRowSchema } from "../rows/card-set.js";
import {
  cardFaceRowSchema,
  cardIdSchema,
  cardRowSchema,
  editionFaceRowSchema,
  editionRowSchema,
  rulingRowSchema,
  sides,
} from "../rows/card.js";
import { parseRow, parseRows, required } from "../rows/corrupt-row.js";
import { imageRowSchema } from "../rows/image.js";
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
import { countRowSchema, readOnly } from "./read-only.js";

// 表の行は repository と同じ rows/ の schema で確かめる。ここに置くのは、この query だけが選ぶ列の組。

const referenceViewRowSchema = z.object({
  fromCardId: cardIdSchema,
  kind: z.string().transform(ReferenceKind),
  targetCardId: cardIdSchema.nullable(),
});

const editionFaceWithImageRowSchema = z
  .object({ face: editionFaceRowSchema, image: imageRowSchema.nullable() })
  .transform(({ face, image }) => ({ ...face, image }));

type CardRow = z.output<typeof cardRowSchema>;
type EditionRow = z.output<typeof editionRowSchema>;
type EditionFaceWithImageRow = z.output<typeof editionFaceWithImageRowSchema>;

/** 読み取り専用のトランザクションでカタログを読む。 */
export class DrizzleCatalogQueries implements CatalogQueries {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async listCards({
    limit,
    offset,
    name,
  }: {
    limit: number;
    offset: number;
    name?: string;
  }): Promise<CardPage> {
    return await readOnly(this.#db, async (tx) => {
      const { total, rows } =
        name === undefined
          ? await allCards(tx, { limit, offset })
          : await cardsNamed(tx, name, { limit, offset });
      const roots = parseRows("cards", cardRowSchema, rows);
      return { items: await this.#cardViews(tx, roots), total, limit, offset };
    });
  }

  async findCard(id: CardId): Promise<CardView | null> {
    return await readOnly(this.#db, async (tx) => {
      const [row] = await tx.select().from(cards).where(eq(cards.id, id));
      if (row === undefined) return null;
      const [view] = await this.#cardViews(tx, [parseRow("cards", cardRowSchema, row)]);
      return view!;
    });
  }

  async findEdition(id: CardEditionId): Promise<CardEditionView | null> {
    return await readOnly(this.#db, async (tx) => {
      const [row] = await tx.select().from(cardEditions).where(eq(cardEditions.id, id));
      if (row === undefined) return null;
      return editionView(
        parseRow("card_editions", editionRowSchema, row),
        await editionFaces(tx, [id]),
      );
    });
  }

  async listSets(): Promise<readonly CardSetView[]> {
    const rows = await this.#db
      .select()
      .from(cardSets)
      .orderBy(sql`${cardSets.releaseDate} asc nulls last`, asc(cardSets.id));
    return parseRows("card_sets", cardSetRowSchema, rows).map((s) => ({
      id: s.id,
      prefix: s.prefix,
      name: s.name,
      language: s.language,
      releaseDate: s.releaseDate,
    }));
  }

  /**
   * roots の順に、カードを組み立てる。問い合わせはカードの数によらず 5 回で済ませる。
   * エディションの面は、返す 1 つのエディションの分だけを読む。ほかのエディションは id しか返さないため。
   */
  async #cardViews(tx: Tx, roots: readonly CardRow[]): Promise<CardView[]> {
    if (roots.length === 0) return [];
    const ids = roots.map((r) => r.id);
    const faces = parseRows(
      "card_faces",
      cardFaceRowSchema,
      await tx.select().from(cardFaces).where(inArray(cardFaces.cardId, ids)),
    );
    const rulings = parseRows(
      "card_rulings",
      rulingRowSchema,
      await tx
        .select()
        .from(cardRulings)
        .where(inArray(cardRulings.cardId, ids))
        .orderBy(asc(cardRulings.position)),
    );
    // 参照先は slug で持つので、どちらかの面がその slug のカードに直す。面の slug は表裏を通して一意なので、
    // 1 つの参照に 2 枚は当たらない。
    const references = parseRows(
      "card_references",
      referenceViewRowSchema,
      await tx
        .select({
          fromCardId: cardReferences.fromCardId,
          kind: cardReferences.kind,
          targetCardId: cardFaces.cardId,
        })
        .from(cardReferences)
        .leftJoin(cardFaces, eq(cardFaces.slug, cardReferences.toSlug))
        .where(inArray(cardReferences.fromCardId, ids))
        .orderBy(asc(cardReferences.kind), asc(cardReferences.toSlug)),
    );
    const editions = parseRows(
      "card_editions",
      editionRowSchema,
      await tx
        .select()
        .from(cardEditions)
        .where(inArray(cardEditions.cardId, ids))
        .orderBy(asc(cardEditions.id)),
    );

    const cardsWithEditions = roots.map((root) => {
      const own = editions.filter((e) => e.cardId === root.id);
      const shown = required(
        displayEdition(own),
        "card_editions",
        `カード ${root.id} のエディション`,
      );
      return { root, own, shown };
    });
    const faceRows = await editionFaces(
      tx,
      cardsWithEditions.map((c) => c.shown.id),
    );

    return cardsWithEditions.map(({ root, own, shown }) => {
      const { front, back } = sides(
        faces.filter((f) => f.cardId === root.id),
        "card_faces",
        `カード ${root.id}`,
      );
      return {
        id: root.id,
        front: cardFaceView(front.face),
        back: back === null ? null : cardFaceView(back.face),
        legality: root.legality,
        rulings: rulings.filter((r) => r.cardId === root.id).map((r) => r.ruling),
        references: references
          .filter((r) => r.fromCardId === root.id)
          .map(({ kind, targetCardId }) => ({ kind, targetCardId })),
        defaultEdition: editionView(shown, faceRows),
        editionIds: own.filter((e) => e.withdrawnAt === null).map((e) => e.id),
      };
    });
  }
}

type Page = { readonly limit: number; readonly offset: number };

/**
 * 名前の中の語と探す文字列の似かた（pg_trgm の word_similarity）が、これ以上なら似ているとみなす。
 * 決めた根拠は docs/catalog-search.md にある。
 */
const WORD_SIMILARITY_THRESHOLD = 0.5;

/** 取り下げていないカードを、表の面の名前の順に 1 ページ読む。 */
async function allCards(tx: Tx, { limit, offset }: Page) {
  const active = isNull(cards.withdrawnAt);
  const [countRow] = await tx.select({ total: count() }).from(cards).where(active);
  const page = await tx
    .select({ card: cards })
    .from(cards)
    .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")))
    .where(active)
    .orderBy(asc(cardFaces.name), asc(cards.id))
    .limit(limit)
    .offset(offset);
  return {
    total: parseRow("cards", countRowSchema, countRow).total,
    rows: page.map((r) => r.card),
  };
}

/**
 * どちらかの面の名前が name に似ている、取り下げていないカードを 1 ページ読む。並べる順は CatalogQueries.listCards。
 * 面ごとに比べてからカードごとにまとめ、両面とも似ているカードを 1 枚と数える。
 */
async function cardsNamed(tx: Tx, name: string, { limit, offset }: Page) {
  // LIKE は name の % と _ を特別な文字として読むので、strpos で含むかを見る
  const contains = sql`strpos(lower(${cardFaces.name}), lower(${name})) > 0`;
  const similarity = sql`word_similarity(${name}, ${cardFaces.name})`;
  const matched = tx
    .select({
      cardId: cardFaces.cardId,
      contains: sql<boolean>`bool_or(${contains})`.as("contains"),
      similarity: sql<number>`max(${similarity})`.as("similarity"),
    })
    .from(cardFaces)
    .where(or(contains, sql`${similarity} >= ${WORD_SIMILARITY_THRESHOLD}`))
    .groupBy(cardFaces.cardId)
    .as("matched");
  const active = isNull(cards.withdrawnAt);

  const [countRow] = await tx
    .select({ total: count() })
    .from(cards)
    .innerJoin(matched, eq(matched.cardId, cards.id))
    .where(active);
  const page = await tx
    .select({ card: cards })
    .from(cards)
    .innerJoin(matched, eq(matched.cardId, cards.id))
    .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")))
    .where(active)
    .orderBy(desc(matched.contains), desc(matched.similarity), asc(cardFaces.name), asc(cards.id))
    .limit(limit)
    .offset(offset);
  return {
    total: parseRow("cards", countRowSchema, countRow).total,
    rows: page.map((r) => r.card),
  };
}

function cardFaceView(face: CardFace): CardFaceView {
  return { sourceId: face.sourceId, characteristics: face.characteristics };
}

/** rows から、このエディションの面を拾って組み立てる。 */
function editionView(
  edition: EditionRow,
  rows: readonly EditionFaceWithImageRow[],
): CardEditionView {
  const { front, back } = sides(
    rows.filter((r) => r.editionId === edition.id),
    "card_edition_faces",
    `エディション ${edition.id}`,
  );
  return {
    id: edition.id,
    setId: edition.setId,
    collectorNumber: edition.collectorNumber,
    rarity: edition.rarity,
    isDefault: edition.isDefault,
    front: editionFaceView(front),
    back: back === null ? null : editionFaceView(back),
  };
}

function editionFaceView({ face, image }: EditionFaceWithImageRow): CardEditionFaceView {
  return {
    sourceId: face.sourceId,
    illustrator: face.illustrator,
    collaborators: face.collaborators,
    flavor: face.flavor,
    image:
      image === null
        ? null
        : {
            path: imagePath(image.storageKey),
            width: image.dimensions.width,
            height: image.dimensions.height,
          },
  };
}

async function editionFaces(
  tx: Tx,
  editionIds: CardEditionId[],
): Promise<EditionFaceWithImageRow[]> {
  return parseRows(
    "card_edition_faces",
    editionFaceWithImageRowSchema,
    await tx
      .select({ face: cardEditionFaces, image: images })
      .from(cardEditionFaces)
      .leftJoin(images, eq(images.id, cardEditionFaces.imageId))
      .where(inArray(cardEditionFaces.editionId, editionIds)),
  );
}

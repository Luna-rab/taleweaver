import { and, asc, count, desc, eq, inArray, isNotNull, isNull, type SQL, sql } from "drizzle-orm";
import { z } from "zod";

import {
  type CardEditionFaceView,
  type CardEditionView,
  type CardFaceView,
  type CardFilter,
  type CardFilterOptions,
  type CardPage,
  type CardSetView,
  type CardSort,
  type CardView,
  type CatalogQueries,
  displayEdition,
} from "../../../application/queries/catalog-queries.js";
import type { CardFace } from "../../../domain/aggregates/card/entities/card-face.js";
import type { CardCost } from "../../../domain/value-objects/card-cost.js";
import type { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import type { CardId } from "../../../domain/value-objects/card-id.js";
import { Illustrator } from "../../../domain/value-objects/illustrator.js";
import { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import { Subtype } from "../../../domain/value-objects/subtype.js";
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
import { editionCondition, faceCondition, nameCloseness, textCloseness } from "./card-filter.js";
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

const optionSchema = <T>(value: z.ZodType<T>) => z.object({ value }).transform((r) => r.value);
const subtypeOptionSchema = optionSchema(z.string().transform(Subtype));
const illustratorOptionSchema = optionSchema(z.string().transform(Illustrator));
const rarityOptionSchema = optionSchema(editionRowSchema.shape.rarity);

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
    sort = "nameAsc",
    ...filter
  }: CardFilter & Page & { readonly sort?: CardSort }): Promise<CardPage> {
    return await readOnly(this.#db, async (tx) => {
      const { total, rows } = await searchCards(tx, filter, sort, { limit, offset });
      const roots = parseRows("cards", cardRowSchema, rows);
      return { items: await this.#cardViews(tx, roots), total, limit, offset };
    });
  }

  async listCardFilterOptions(): Promise<CardFilterOptions> {
    return await readOnly(this.#db, async (tx) => {
      const subtypes = await tx
        .selectDistinct({ value: sql`unnest(${cardFaces.subtypes})`.as("value") })
        .from(cardFaces)
        .innerJoin(cards, eq(cards.id, cardFaces.cardId))
        .where(isNull(cards.withdrawnAt))
        .orderBy(sql`value`);

      const shown = and(isNull(cards.withdrawnAt), isNull(cardEditions.withdrawnAt));
      const name = cardEditionFaces.illustrator;
      const illustrators = await tx
        .select({ value: sql`mode() within group (order by ${name})` })
        .from(cardEditionFaces)
        .innerJoin(cardEditions, eq(cardEditions.id, cardEditionFaces.editionId))
        .innerJoin(cards, eq(cards.id, cardEditions.cardId))
        .where(and(shown, isNotNull(name)))
        .groupBy(sql`lower(${name})`)
        .orderBy(sql`lower(${name})`);
      const rarities = await tx
        .selectDistinct({ value: cardEditions.rarity })
        .from(cardEditions)
        .innerJoin(cards, eq(cards.id, cardEditions.cardId))
        .where(shown)
        .orderBy(asc(cardEditions.rarity));

      return {
        subtypes: parseRows("card_faces", subtypeOptionSchema, subtypes),
        illustrators: parseRows("card_edition_faces", illustratorOptionSchema, illustrators),
        rarities: parseRows("card_editions", rarityOptionSchema, rarities),
      };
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
 * コストの種類の並ぶ順。Record にするのは、種類を足したときに型検査で気づくため。
 * frontend の枠の「整列」（features/canvas/domain/card-order.ts の COST_TYPE_ORDER）と同じ順。変えるときは両方を変える。
 */
const COST_TYPE_ORDER = {
  memory: 0,
  aria: 1,
  reserve: 2,
  none: 3,
} satisfies Record<CardCost["type"], number>;

const costTypeOrder = sql`case ${cardFaces.costType} ${sql.join(
  Object.entries(COST_TYPE_ORDER).map(([type, order]) => sql`when ${type} then ${order}::int`),
  sql` `,
)} end`;

/** 並べ方ごとの、名前と id の順の前に比べるもの。X コストの値は NULL なので、どちらの向きでも後ろに置く。 */
const SORT_ORDER: Record<CardSort, readonly SQL[]> = {
  nameAsc: [],
  nameDesc: [desc(cardFaces.name)],
  costAsc: [costTypeOrder, sql`${cardFaces.costValue} asc nulls last`],
  costDesc: [costTypeOrder, sql`${cardFaces.costValue} desc nulls last`],
};

/**
 * 条件に合う、取り下げていないカードを 1 ページ読む。並べる順は CatalogQueries.listCards。
 * 面ごとに比べてからカードごとにまとめ、両面とも合うカードを 1 枚と数える。
 */
async function searchCards(tx: Tx, filter: CardFilter, sort: CardSort, { limit, offset }: Page) {
  const name = nameCloseness(filter.name);
  const text = textCloseness(filter.text);
  const matched = tx
    .select({
      cardId: cardFaces.cardId,
      nameContains: sql<boolean>`bool_or(${name.contains})`.as("name_contains"),
      nameSimilarity: sql<number>`max(${name.similarity})`.as("name_similarity"),
      textContains: sql<boolean>`bool_or(${text.contains})`.as("text_contains"),
      textSimilarity: sql<number>`max(${text.similarity})`.as("text_similarity"),
    })
    .from(cardFaces)
    .where(faceCondition(filter))
    .groupBy(cardFaces.cardId)
    .as("matched");
  const active = and(isNull(cards.withdrawnAt), editionCondition(tx, filter));

  const page = await tx
    .select({ card: cards, total: sql`count(*) over()`.mapWith(Number) })
    .from(cards)
    .innerJoin(matched, eq(matched.cardId, cards.id))
    .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")))
    .where(active)
    .orderBy(
      ...(filter.name === undefined
        ? SORT_ORDER[sort]
        : [
            desc(matched.nameContains),
            desc(matched.nameSimilarity),
            desc(matched.textContains),
            desc(matched.textSimilarity),
          ]),
      asc(cardFaces.name),
      asc(cards.id),
    )
    .limit(limit)
    .offset(offset);
  // 総数は、面をもう一度比べずに済むよう、ページと一緒に数える。offset が総数を超えると行がなく総数も読めないので、数え直す。
  const [totalRow] =
    page.length > 0
      ? page
      : await tx
          .select({ total: count() })
          .from(cards)
          .innerJoin(matched, eq(matched.cardId, cards.id))
          .where(active);
  return {
    total: parseRow("cards", countRowSchema, totalRow).total,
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

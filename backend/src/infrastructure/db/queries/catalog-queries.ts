import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import type {
  CardEditionFaceView,
  CardEditionView,
  CardPage,
  CardSetView,
  CardView,
  CatalogQueries,
} from "../../../application/queries/catalog-queries.js";
import type { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import type { CardId } from "../../../domain/value-objects/card-id.js";
import { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import { imagePath } from "../../storage/storage-key.js";
import type { Database, Tx } from "../client.js";
import { cardSetRowSchema } from "../rows/card-set.js";
import {
  cardFaceRowSchema,
  cardIdRowSchema,
  cardIdSchema,
  cardRowSchema,
  editionFaceRowSchema,
  editionRowSchema,
  rulingRowSchema,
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

// 表の行は repository と同じ rows/ の schema で確かめる。ここに置くのは、この query だけが選ぶ列の組。

const countRowSchema = z.object({ total: z.number().int().nonnegative() });

const referenceViewRowSchema = z.object({
  fromCardId: cardIdSchema,
  kind: z.string().transform(ReferenceKind),
  targetCardId: cardIdSchema.nullable(),
});

const editionFaceWithImageRowSchema = z.object({
  face: editionFaceRowSchema,
  image: imageRowSchema.nullable(),
});

type EditionRow = z.output<typeof editionRowSchema>;
type EditionFaceRow = z.output<typeof editionFaceWithImageRowSchema>;

/** 読み取り専用のトランザクションでカタログを読む。 */
export class DrizzleCatalogQueries implements CatalogQueries {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async listCards({ limit, offset }: { limit: number; offset: number }): Promise<CardPage> {
    return await this.#read(async (tx) => {
      const active = isNull(cards.withdrawnAt);
      const [countRow] = await tx.select({ total: count() }).from(cards).where(active);
      const { total } = parseRow("cards", countRowSchema, countRow);
      const page = parseRows(
        "cards",
        cardIdRowSchema,
        await tx
          .select({ id: cards.id })
          .from(cards)
          .innerJoin(cardFaces, and(eq(cardFaces.cardId, cards.id), eq(cardFaces.side, "front")))
          .where(active)
          .orderBy(asc(cardFaces.name), asc(cards.id))
          .limit(limit)
          .offset(offset),
      );
      const items = await this.#cardViews(
        tx,
        page.map((r) => r.id),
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
    const roots = parseRows(
      "cards",
      cardRowSchema,
      await tx
        .select()
        .from(cards)
        .where(inArray(cards.id, [...ids])),
    );
    const faces = parseRows(
      "card_faces",
      cardFaceRowSchema,
      await tx
        .select()
        .from(cardFaces)
        .where(inArray(cardFaces.cardId, [...ids])),
    );
    const rulings = parseRows(
      "card_rulings",
      rulingRowSchema,
      await tx
        .select()
        .from(cardRulings)
        .where(inArray(cardRulings.cardId, [...ids]))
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
        .where(inArray(cardReferences.fromCardId, [...ids]))
        .orderBy(asc(cardReferences.kind), asc(cardReferences.toSlug)),
    );
    const editions = parseRows(
      "card_editions",
      editionRowSchema,
      await tx
        .select()
        .from(cardEditions)
        .where(inArray(cardEditions.cardId, [...ids]))
        .orderBy(asc(cardEditions.id)),
    );
    const faceRows = await editionFaces(
      tx,
      editions.map((e) => e.id),
    );

    return roots
      .toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      .map((root) => {
        const own = faces.filter((f) => f.cardId === root.id);
        const ownEditions = editions.filter((e) => e.cardId === root.id);
        const active = ownEditions.filter((e) => e.withdrawnAt === null);
        // 既定のないカードが取得元に実在する。そのときは id の順で最初のものを返す。
        const chosen = required(
          ownEditions.find((e) => e.isDefault) ?? active[0] ?? ownEditions[0],
          "card_editions",
          `カード ${root.id} のエディション`,
        );
        const front = required(
          own.find((f) => f.side === "front"),
          "card_faces",
          `カード ${root.id} の表の面`,
        ).face;
        const back = own.find((f) => f.side === "back")?.face;
        return {
          id: root.id,
          front: { sourceId: front.sourceId, characteristics: front.characteristics },
          back:
            back === undefined
              ? null
              : { sourceId: back.sourceId, characteristics: back.characteristics },
          legality: root.legality,
          rulings: rulings.filter((r) => r.cardId === root.id).map((r) => r.ruling),
          references: references
            .filter((r) => r.fromCardId === root.id)
            .map(({ kind, targetCardId }) => ({ kind, targetCardId })),
          defaultEdition: editionView(chosen, faceRows),
          editionIds: active.map((e) => e.id),
        };
      });
  }
}

/** rows から、このエディションの面を拾って組み立てる。表の面の行が無ければ壊れた行として投げる。 */
function editionView(edition: EditionRow, rows: readonly EditionFaceRow[]): CardEditionView {
  const own = rows.filter((r) => r.face.editionId === edition.id);
  const back = own.find((r) => r.face.side === "back");
  return {
    id: edition.id,
    setId: edition.setId,
    collectorNumber: edition.collectorNumber,
    rarity: edition.rarity,
    isDefault: edition.isDefault,
    front: editionFaceView(
      required(
        own.find((r) => r.face.side === "front"),
        "card_edition_faces",
        `エディション ${edition.id} の表の面`,
      ),
    ),
    back: back === undefined ? null : editionFaceView(back),
  };
}

function editionFaceView({ face: { face }, image }: EditionFaceRow): CardEditionFaceView {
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
  editionIds: readonly CardEditionId[],
): Promise<EditionFaceRow[]> {
  return parseRows(
    "card_edition_faces",
    editionFaceWithImageRowSchema,
    await tx
      .select({ face: cardEditionFaces, image: images })
      .from(cardEditionFaces)
      .leftJoin(images, eq(images.id, cardEditionFaces.imageId))
      .where(inArray(cardEditionFaces.editionId, [...editionIds])),
  );
}

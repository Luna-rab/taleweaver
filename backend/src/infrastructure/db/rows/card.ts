import { z } from "zod";

import type { CardEditionFace } from "../../../domain/aggregates/card/entities/card-edition-face.js";
import { parseCardEditionFace } from "../../../domain/aggregates/card/entities/card-edition-face.js";
import type { CardEdition } from "../../../domain/aggregates/card/entities/card-edition.js";
import { parseCardFace } from "../../../domain/aggregates/card/entities/card-face.js";
import { CalendarDate } from "../../../domain/value-objects/calendar-date.js";
import { PAID_COST_TYPES } from "../../../domain/value-objects/card-cost.js";
import { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { CardFaceSlug } from "../../../domain/value-objects/card-face-slug.js";
import { CardId } from "../../../domain/value-objects/card-id.js";
import { CardReference } from "../../../domain/value-objects/card-reference.js";
import { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import { CollectorNumber } from "../../../domain/value-objects/collector-number.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { Legality } from "../../../domain/value-objects/legality.js";
import { Rarity } from "../../../domain/value-objects/rarity.js";
import { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import { RulingDescription } from "../../../domain/value-objects/ruling-description.js";
import { RulingTitle } from "../../../domain/value-objects/ruling-title.js";
import { Ruling } from "../../../domain/value-objects/ruling.js";
import { required } from "./corrupt-row.js";

// カードの表の行の schema。形を zod で確かめ、業務の規則は value object とエンティティの parse に任せる（規則を 2 か所に書かない）。
// select() は表の列をすべて返すので、使わない列は z.object が落とす。

export const cardIdSchema = z.uuid().transform(CardId);
export const editionIdSchema = z.uuid().transform(CardEditionId);
const sideSchema = z.enum(["front", "back"]);

export const cardIdRowSchema = z.object({ id: cardIdSchema });

export const cardRowSchema = z.object({
  id: cardIdSchema,
  version: z.number().int().positive(),
  legality: z.record(z.string(), z.number()).transform(Legality),
  withdrawnAt: z.date().nullable(),
});

// コストは 3 つの列で持つ。X コストは cost_value を NULL にし、cost_is_x で表す（schema.ts）。
const costColumnsSchema = z.union([
  z
    .object({ costType: z.literal("none"), costValue: z.null(), costIsX: z.literal(false) })
    .transform(() => ({ type: "none" as const })),
  z
    .object({
      costType: z.enum(PAID_COST_TYPES),
      costValue: z.null(),
      costIsX: z.literal(true),
    })
    .transform((c) => ({ type: c.costType, value: "X" as const })),
  z
    .object({
      costType: z.enum(PAID_COST_TYPES),
      costValue: z.number().int(),
      costIsX: z.literal(false),
    })
    .transform((c) => ({ type: c.costType, value: c.costValue })),
]);

const stat = z.number().int().nullable();

export const cardFaceRowSchema = z
  .object({
    cardId: cardIdSchema,
    side: sideSchema,
    sourceId: z.string(),
    slug: z.string(),
    name: z.string(),
    elements: z.array(z.string()),
    classes: z.array(z.string()),
    types: z.array(z.string()),
    subtypes: z.array(z.string()),
    costType: z.unknown(),
    costValue: z.unknown(),
    costIsX: z.unknown(),
    level: stat,
    life: stat,
    power: stat,
    durability: stat,
    speed: z.enum(["slow", "fast"]).nullable(),
    effect: z.string().nullable(),
    effectRaw: z.string().nullable(),
    sourceUpdatedAt: z.date(),
  })
  .transform(({ cardId, side, costType, costValue, costIsX, ...face }) => ({
    cardId,
    side,
    face: parseCardFace({
      ...face,
      cost: costColumnsSchema.parse({ costType, costValue, costIsX }),
    }),
  }));

export const rulingRowSchema = z
  .object({
    cardId: cardIdSchema,
    title: z.string().transform(RulingTitle).nullable(),
    addedOn: z.string().transform(CalendarDate),
    description: z.string().transform(RulingDescription),
  })
  .transform(({ cardId, ...ruling }) => ({ cardId, ruling: Ruling(ruling) }));

export const referenceRowSchema = z
  .object({
    fromCardId: cardIdSchema,
    kind: z.string().transform(ReferenceKind),
    toSlug: z.string().transform(CardFaceSlug),
  })
  .transform(({ fromCardId, kind, toSlug }) => ({
    fromCardId,
    reference: CardReference({ kind, targetSlug: toSlug }),
  }));

export const editionRowSchema = z.object({
  id: editionIdSchema,
  cardId: cardIdSchema,
  setId: z.uuid().transform(CardSetId),
  collectorNumber: z.string().transform(CollectorNumber),
  rarity: z.number().int().transform(Rarity),
  isDefault: z.boolean(),
  withdrawnAt: z.date().nullable(),
});

export const editionFaceRowSchema = z
  .object({
    editionId: editionIdSchema,
    side: sideSchema,
    sourceId: z.string(),
    slug: z.string(),
    illustrator: z.string().nullable(),
    collaborators: z.array(z.string()),
    flavor: z.string().nullable(),
    imageSourcePath: z.string(),
    imageId: z.uuid().transform(ImageId).nullable(),
    sourceUpdatedAt: z.date(),
  })
  .transform(({ editionId, side, imageId, ...face }) => ({
    editionId,
    side,
    face: { ...parseCardEditionFace(face), imageId } satisfies CardEditionFace,
  }));

type EditionRow = z.output<typeof editionRowSchema>;
type EditionFaceRow = z.output<typeof editionFaceRowSchema>;

/**
 * 1 枚のカードか 1 つのエディションの面の行から、表と裏を取る。表の面の行が無ければ壊れた行として投げる。
 * owner はエラーに載せる持ち主（「カード <id>」など）。
 */
export function sides<T extends { readonly side: "front" | "back" }>(
  rows: readonly T[],
  table: string,
  owner: string,
): { readonly front: T; readonly back: T | null } {
  return {
    front: required(
      rows.find((r) => r.side === "front"),
      table,
      `${owner} の表の面`,
    ),
    back: rows.find((r) => r.side === "back") ?? null,
  };
}

/** エディションの行と、その面の行から組み立てる。 */
export function toEdition(row: EditionRow, faces: readonly EditionFaceRow[]): CardEdition {
  const { front, back } = sides(
    faces.filter((f) => f.editionId === row.id),
    "card_edition_faces",
    `エディション ${row.id}`,
  );
  const { cardId: _, ...edition } = row;
  return { ...edition, front: front.face, back: back?.face ?? null };
}

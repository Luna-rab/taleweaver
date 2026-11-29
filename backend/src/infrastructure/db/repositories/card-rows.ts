import type { CalendarDate } from "../../../domain/value-objects/calendar-date.js";
import { CardCharacteristics } from "../../../domain/value-objects/card-characteristics.js";
import type { CardClass } from "../../../domain/value-objects/card-class.js";
import type { CardCost } from "../../../domain/value-objects/card-cost.js";
import type { CardFaceSlug } from "../../../domain/value-objects/card-face-slug.js";
import type { CardName } from "../../../domain/value-objects/card-name.js";
import type { CardReference } from "../../../domain/value-objects/card-reference.js";
import type { CardSpeed } from "../../../domain/value-objects/card-speed.js";
import type { CardType } from "../../../domain/value-objects/card-type.js";
import type { EffectText } from "../../../domain/value-objects/effect-text.js";
import type { Element } from "../../../domain/value-objects/element.js";
import type { ReferenceKind } from "../../../domain/value-objects/reference-kind.js";
import type { RulingDescription } from "../../../domain/value-objects/ruling-description.js";
import type { RulingTitle } from "../../../domain/value-objects/ruling-title.js";
import type { Ruling } from "../../../domain/value-objects/ruling.js";
import type { StatValue } from "../../../domain/value-objects/stat-value.js";
import type { Subtype } from "../../../domain/value-objects/subtype.js";
import type { cardFaces, cardReferences, cardRulings } from "../schema.js";

// カードの行を value object に戻す。repository と読み取り用の query が使う。
// DB の値は保存する前に集約が確かめているので、型だけを付ける。CardCharacteristics は
// 項目を組み立ててから型を付けるため、コンストラクタを通す（検証は通る）。

export function toCharacteristics(row: typeof cardFaces.$inferSelect): CardCharacteristics {
  const cost: CardCost = (
    row.costType === "none"
      ? { type: "none" }
      : { type: row.costType, value: row.costIsX ? "X" : row.costValue! }
  ) as CardCost;
  return CardCharacteristics({
    name: row.name as CardName,
    elements: row.elements as Element[],
    classes: row.classes as CardClass[],
    types: row.types as CardType[],
    subtypes: row.subtypes as Subtype[],
    cost,
    level: row.level as StatValue | null,
    life: row.life as StatValue | null,
    power: row.power as StatValue | null,
    durability: row.durability as StatValue | null,
    speed: row.speed as CardSpeed | null,
    effect: row.effect as EffectText | null,
  });
}

export function toRuling(row: typeof cardRulings.$inferSelect): Ruling {
  return {
    title: row.title as RulingTitle | null,
    addedOn: row.addedOn as CalendarDate,
    description: row.description as RulingDescription,
  } as Ruling;
}

export function toReference(row: typeof cardReferences.$inferSelect): CardReference {
  return {
    kind: row.kind as ReferenceKind,
    targetSlug: row.toSlug as CardFaceSlug,
  } as CardReference;
}

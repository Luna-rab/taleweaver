import { randomUUIDv7 } from "node:crypto";

import type { Board } from "../../../../domain/aggregates/board/entities/board.js";
import type { CardSet } from "../../../../domain/aggregates/card-set/entities/card-set.js";
import type {
  CardEditionFaceSnapshot,
  CardFaceSnapshot,
} from "../../../../domain/aggregates/card/commands.js";
import {
  type CardEditionFace,
  parseCardEditionFace,
} from "../../../../domain/aggregates/card/entities/card-edition-face.js";
import type { CardEdition } from "../../../../domain/aggregates/card/entities/card-edition.js";
import {
  type CardFace,
  parseCardFace,
} from "../../../../domain/aggregates/card/entities/card-face.js";
import type { Card } from "../../../../domain/aggregates/card/entities/card.js";
import type { Image } from "../../../../domain/aggregates/image/entities/image.js";
import { BoardId } from "../../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../../domain/value-objects/board-name.js";
import { ByteSize } from "../../../../domain/value-objects/byte-size.js";
import { CalendarDate } from "../../../../domain/value-objects/calendar-date.js";
import { CanvasId } from "../../../../domain/value-objects/canvas-id.js";
import { CanvasName } from "../../../../domain/value-objects/canvas-name.js";
import { CardEditionId } from "../../../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../../../domain/value-objects/card-id.js";
import { CardSetId } from "../../../../domain/value-objects/card-set-id.js";
import { CardSetLanguage } from "../../../../domain/value-objects/card-set-language.js";
import { CardSetName } from "../../../../domain/value-objects/card-set-name.js";
import { CardSetPrefix } from "../../../../domain/value-objects/card-set-prefix.js";
import { CardSetSourceId } from "../../../../domain/value-objects/card-set-source-id.js";
import { CollectorNumber } from "../../../../domain/value-objects/collector-number.js";
import { ETag } from "../../../../domain/value-objects/etag.js";
import { ImageContentType } from "../../../../domain/value-objects/image-content-type.js";
import { ImageDimensions } from "../../../../domain/value-objects/image-dimensions.js";
import { ImageId } from "../../../../domain/value-objects/image-id.js";
import { Legality } from "../../../../domain/value-objects/legality.js";
import { Rarity } from "../../../../domain/value-objects/rarity.js";
import { StorageKey } from "../../../../domain/value-objects/storage-key.js";

/** 版 0 のボード。 */
export function board(overrides: Partial<Board> = {}): Board {
  return {
    id: BoardId(randomUUIDv7()),
    version: 0,
    name: BoardName("デッキ案"),
    canvases: [{ id: CanvasId(randomUUIDv7()), name: CanvasName("キャンバス") }],
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

/** 版 0 のセット。一意制約のある sourceId と略号は、呼ぶたびに変える。 */
export function cardSet(overrides: Partial<CardSet> = {}): CardSet {
  const suffix = randomUUIDv7().slice(-8);
  return {
    id: CardSetId(randomUUIDv7()),
    version: 0,
    sourceId: CardSetSourceId(`set-${suffix}`),
    prefix: CardSetPrefix(`P${suffix}`.toUpperCase()),
    name: CardSetName("Test Set"),
    language: CardSetLanguage("EN"),
    releaseDate: CalendarDate("2026-01-02"),
    sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

/** 版 0 の、表だけのカード。 */
export function card(overrides: Partial<Card> & Pick<Card, "editions">): Card {
  return {
    id: CardId(randomUUIDv7()),
    version: 0,
    front: cardFace(),
    back: null,
    legality: Legality({}),
    rulings: [],
    references: [],
    withdrawnAt: null,
    ...overrides,
  };
}

/** カードの面。一意制約のある sourceId と slug は、呼ぶたびに変える。 */
export function cardFace(overrides: Partial<CardFaceSnapshot> = {}): CardFace {
  const key = randomUUIDv7();
  return parseCardFace({
    sourceId: key,
    slug: key,
    name: "Some Card",
    elements: ["NORM"],
    classes: [],
    types: ["ACTION"],
    subtypes: [],
    cost: { type: "reserve", value: 9 },
    level: null,
    life: null,
    power: null,
    durability: null,
    speed: null,
    effect: null,
    effectRaw: null,
    sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  });
}

/** 既定でない、表だけのエディション。 */
export function cardEdition(
  overrides: Partial<CardEdition> & Pick<CardEdition, "setId">,
): CardEdition {
  return {
    id: CardEditionId(randomUUIDv7()),
    collectorNumber: CollectorNumber("001A"),
    rarity: Rarity(3),
    isDefault: false,
    withdrawnAt: null,
    front: cardEditionFace(),
    back: null,
    ...overrides,
  };
}

/** エディションの面。一意制約のある sourceId と slug は、呼ぶたびに変える。 */
export function cardEditionFace({
  imageId = null,
  ...overrides
}: Partial<CardEditionFaceSnapshot> & { readonly imageId?: ImageId | null } = {}): CardEditionFace {
  const key = randomUUIDv7();
  return {
    ...parseCardEditionFace({
      sourceId: key,
      slug: key,
      illustrator: "someone",
      collaborators: ["helper"],
      flavor: "A flavor.",
      imageSourcePath: `/cards/images/${key}.jpg`,
      sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
      ...overrides,
    }),
    imageId,
  };
}

/** 版 0 の画像。一意制約のある置き場の鍵は、呼ぶたびに変える。 */
export function image(overrides: Partial<Image> = {}): Image {
  const id = ImageId(randomUUIDv7());
  return {
    id,
    version: 0,
    storageKey: StorageKey(`images/${id}/${randomUUIDv7()}.jpg`),
    contentType: ImageContentType("image/jpeg"),
    dimensions: ImageDimensions({ width: 500, height: 700 }),
    byteSize: ByteSize(12_345),
    source: { etag: ETag('"abc"') },
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

/** 取得元のカード検索が返す形のカード。テストごとに overrides で項目を差し替える。 */

export const set = {
  id: "set-1",
  prefix: "DOA 1st",
  name: "Dawn of Ashes",
  language: "EN",
  release_date: "2024-01-24T00:00:00",
  last_update: "2025-01-18T17:40:17.152+00:00",
};

export function face(uuid: string, overrides: Record<string, unknown> = {}) {
  return {
    uuid,
    slug: `${uuid}-slug`,
    name: "Some Card",
    elements: ["FIRE"],
    classes: ["MAGE"],
    types: ["ACTION"],
    subtypes: ["SPELL"],
    cost: { type: "reserve", value: "X" },
    level: null,
    life: null,
    power: null,
    durability: null,
    speed: true,
    effect: "effect",
    effect_raw: "effect",
    last_update: "2026-08-22T02:35:43.346Z",
    ...overrides,
  };
}

export function editionFace(uuid: string) {
  return {
    uuid,
    slug: `${uuid}-slug`,
    illustrator: "someone",
    collaborators: [],
    flavor: null,
    image: `/cards/images/${uuid}.jpg`,
    last_update: "2026-10-29T12:19:53.549+00:00",
  };
}

/** 裏面のあるエディションを 1 つ持つカード。 */
export function card(uuid: string, overrides: Record<string, unknown> = {}) {
  return {
    ...face(uuid),
    legality: null,
    rule: [{ title: "", date_added: "2023-2-6", description: "A ruling." }],
    references: [{ kind: "GENERATE", slug: "crystal-mastery", direction: "TO" }],
    editions: [
      {
        ...editionFace(`${uuid}-ed`),
        collector_number: "001",
        rarity: 1,
        is_default: true,
        set,
        other_orientations: [
          { ...face(`${uuid}-back`, { speed: null }), edition: editionFace(`${uuid}-ed-back`) },
        ],
      },
    ],
    ...overrides,
  };
}

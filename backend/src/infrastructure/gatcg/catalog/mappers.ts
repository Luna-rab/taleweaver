import type { CardSetSnapshot } from "../../../domain/aggregates/card-set/commands.js";
import type {
  CardEditionFaceSnapshot,
  CardFaceSnapshot,
  CardSnapshot,
} from "../../../domain/aggregates/card/commands.js";
import { normalizeText } from "../../../domain/value-objects/utils/normalize-text.js";
import type { GatcgCard, GatcgEditionFace, GatcgFace, GatcgSet } from "./schemas.js";

// 取得元の表記の揺れは、ここで直してから domain に渡す（docs/gatcg-source.md の「表記の揺れ」）。
// 文のうち effect と flavor だけを normalizeText に通さない理由も、そこに書いてある。

export function toCardSnapshot(card: GatcgCard): CardSnapshot {
  // 裏面はカードの項目になく、エディションの other_orientations に入っている。
  const back = card.editions.flatMap((e) => e.other_orientations)[0];
  return {
    front: toFace(card),
    back: back === undefined ? null : toFace(back),
    legality: Object.fromEntries(
      Object.entries(card.legality ?? {}).flatMap(([format, restriction]) =>
        restriction === null ? [] : [[format, restriction.limit]],
      ),
    ),
    rulings: card.rule.map((r) => ({
      title: r.title === "" ? null : r.title,
      addedOn: padDate(r.date_added),
      description: normalizeText(r.description),
    })),
    references: card.references.map((r) => ({ kind: r.kind, targetSlug: r.slug })),
    editions: card.editions.map((e) => {
      const backFace = e.other_orientations[0];
      return {
        setSourceId: e.set.id,
        collectorNumber: e.collector_number,
        rarity: e.rarity,
        isDefault: e.is_default,
        front: toEditionFace(e),
        back: backFace === undefined ? null : toEditionFace(backFace.edition),
      };
    }),
  };
}

/** カードのエディションに埋め込まれたセットを集める。同じ id のセットは最初のものを使う。 */
export function collectSets(cards: readonly GatcgCard[]): CardSetSnapshot[] {
  const sets = Map.groupBy(
    cards.flatMap((c) => c.editions.map((e) => e.set)),
    (set) => set.id,
  );
  return [...sets.values()].map(([first]) => toCardSetSnapshot(first!));
}

function toCardSetSnapshot(set: GatcgSet): CardSetSnapshot {
  return {
    sourceId: set.id,
    prefix: set.prefix,
    name: normalizeText(set.name),
    language: set.language,
    // 時刻つきで返るので日付に直す。
    releaseDate: set.release_date === null ? null : set.release_date.slice(0, 10),
    sourceUpdatedAt: new Date(set.last_update),
  };
}

function toFace(face: GatcgFace): CardFaceSnapshot {
  return {
    sourceId: face.uuid,
    slug: face.slug,
    name: normalizeText(face.name),
    elements: face.elements,
    classes: face.classes,
    types: face.types,
    subtypes: face.subtypes,
    cost:
      face.cost.type === "none"
        ? { type: "none" }
        : {
            type: face.cost.type,
            // X コストは cost.value が "X" で返る（cost_memory などは -1）。
            value: face.cost.value === "X" ? "X" : Number(face.cost.value),
          },
    level: face.level,
    life: face.life,
    power: face.power,
    durability: face.durability,
    speed: face.speed === null ? null : face.speed ? "fast" : "slow",
    effect: face.effect,
    effectRaw: face.effect_raw === null ? null : normalizeText(face.effect_raw),
    sourceUpdatedAt: new Date(face.last_update),
  };
}

function toEditionFace(face: GatcgEditionFace): CardEditionFaceSnapshot {
  return {
    sourceId: face.uuid,
    slug: face.slug,
    illustrator: face.illustrator === null ? null : normalizeText(face.illustrator),
    collaborators: face.collaborators,
    // normalizeText に通すと、残したい改行と全角の句読点が消える。
    flavor: face.flavor?.trim() || null,
    imageSourcePath: face.image,
    sourceUpdatedAt: new Date(face.last_update),
  };
}

/** 裁定の日付は 0 で埋めていないことがある（2023-2-6）。形が違えばそのまま渡し、domain に拒否させる。 */
function padDate(date: string): string {
  return date.replace(
    /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
    (_, y: string, m: string, d: string) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`,
  );
}

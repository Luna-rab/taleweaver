import type { Card } from "../../entities/card.js";
import type { CardAndEditionFaceKeys, FaceKeys } from "../../operations.js";

/** メモリ上の repository 用に、findCardIdsByFaceKeys と同じ比べ方で、カードがどれかの面を持つかを返す。 */
export function hasFaceKey(card: Card, keys: CardAndEditionFaceKeys): boolean {
  const editionFaces = card.editions.flatMap((e) => [
    e.front,
    ...(e.back === null ? [] : [e.back]),
  ]);
  return (
    matches([card.front, ...(card.back === null ? [] : [card.back])], keys.cardFaces) ||
    matches(editionFaces, keys.editionFaces)
  );
}

function matches<SourceId extends string, Slug extends string>(
  faces: readonly { readonly sourceId: SourceId; readonly slug: Slug }[],
  keys: FaceKeys<SourceId, Slug>,
): boolean {
  return faces.some((f) => keys.sourceIds.includes(f.sourceId) || keys.slugs.includes(f.slug));
}

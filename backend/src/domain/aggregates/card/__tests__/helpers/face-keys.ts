import type { Slug } from "../../../../value-objects/slug.js";
import type { SourceId } from "../../../../value-objects/source-id.js";
import type { Card } from "../../entities/card.js";
import type { CardFaceKeys, FaceKeys } from "../../operations.js";

type Face = { readonly sourceId: SourceId; readonly slug: Slug };

/** メモリ上の repository 用に、findCardIdsByFaceKeys と同じ比べ方で、カードがどれかの面を持つかを返す。 */
export function hasFaceKey(card: Card, keys: CardFaceKeys): boolean {
  const editionFaces = card.editions.flatMap((e) => [
    e.front,
    ...(e.back === null ? [] : [e.back]),
  ]);
  return (
    matches([card.front, ...(card.back === null ? [] : [card.back])], keys.cardFaces) ||
    matches(editionFaces, keys.editionFaces)
  );
}

function matches(faces: readonly Face[], keys: FaceKeys): boolean {
  return faces.some((f) => keys.sourceIds.includes(f.sourceId) || keys.slugs.includes(f.slug));
}

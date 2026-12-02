import type { CardId as BackendCardId } from "@taleweaver/backend/api";

import { createBrand } from "@/lib/brand";

/** カタログのカードの id。backend が振る。キャンバスに置いたものの id（CanvasObjectId）とは別物。型は backend のもの。 */
export type CardId = BackendCardId;

export const CardId = createBrand<CardId>();

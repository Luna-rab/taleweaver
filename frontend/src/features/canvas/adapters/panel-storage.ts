import { z } from "zod";

import { cardFaceFields } from "@/features/canvas/adapters/object-fields";
import { TILE_SIZES, type TileSize } from "@/features/canvas/appearance/card-tile";
import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import type { ViewedCard } from "@/features/canvas/domain/viewed-card";
import { CARD_SORTS, type CardSort } from "@/infrastructure/http/card-filter";
import { loadSaved, save } from "@/lib/saved-json";

// ボードに浮かせるパネルについて、このブラウザの localStorage に覚えるもの。id はパネルごとに違う名前。
// load は、覚えていないか壊れていれば null を返す。

const openKey = (id: string) => `taleweaver.${id}-open`;
const boxKey = (id: string) => `taleweaver.${id}-box`;
const TILE_SIZE_KEY = "taleweaver.card-tile-size";
const CARD_SORT_KEY = "taleweaver.card-sort";
const VIEWED_CARDS_KEY = "taleweaver.card-details-trail";

const panelBoxSchema = z.object({
  right: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number().nullable(),
});

const viewedCardsSchema = z.array(z.object(cardFaceFields));

/** 開いているか。 */
export const loadPanelOpen = (id: string): boolean | null => loadSaved(openKey(id), z.boolean());
export const savePanelOpen = (id: string, open: boolean) => save(openKey(id), open);

/** 位置と大きさ。 */
export const loadPanelBox = (id: string): PanelBox | null => loadSaved(boxKey(id), panelBoxSchema);
export const savePanelBox = (id: string, box: PanelBox) => save(boxKey(id), box);

/** 「カードを追加」のパネルのカードの大きさ。 */
export const loadTileSize = (): TileSize | null => loadSaved(TILE_SIZE_KEY, z.enum(TILE_SIZES));
export const saveTileSize = (size: TileSize) => save(TILE_SIZE_KEY, size);

/** 「カードを追加」のパネルのカードの並べ方。 */
export const loadCardSort = (): CardSort | null => loadSaved(CARD_SORT_KEY, z.enum(CARD_SORTS));
export const saveCardSort = (sort: CardSort) => save(CARD_SORT_KEY, sort);

/** カードの詳細のパネルが見せているカードと、そこまでにたどった道筋。 */
export const loadViewedCards = (): readonly ViewedCard[] | null =>
  loadSaved(VIEWED_CARDS_KEY, viewedCardsSchema);
export const saveViewedCards = (cards: readonly ViewedCard[]) => save(VIEWED_CARDS_KEY, cards);

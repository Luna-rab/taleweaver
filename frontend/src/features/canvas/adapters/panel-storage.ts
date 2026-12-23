import { z } from "zod";

import { TILE_SIZES, type TileSize } from "@/features/canvas/appearance/card-tile";
import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import { CARD_SORTS, type CardSort } from "@/infrastructure/http/card-filter";
import { parseJson } from "@/lib/parse-json";

// ボードに浮かせるパネルについて、このブラウザの localStorage に覚えるもの。id はパネルごとに違う名前。

const openKey = (id: string) => `taleweaver.${id}-open`;
const boxKey = (id: string) => `taleweaver.${id}-box`;
const TILE_SIZE_KEY = "taleweaver.card-tile-size";
const CARD_SORT_KEY = "taleweaver.card-sort";

const panelBoxSchema = z.object({
  right: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number().nullable(),
});

/** 覚えていないか壊れていれば null。 */
function load<T>(key: string, schema: z.ZodType<T>): T | null {
  const saved = schema.safeParse(parseJson(localStorage.getItem(key) ?? ""));
  return saved.success ? saved.data : null;
}

/** 開いているか。覚えていないか壊れていれば null。 */
export const loadPanelOpen = (id: string): boolean | null => load(openKey(id), z.boolean());

export function savePanelOpen(id: string, open: boolean) {
  localStorage.setItem(openKey(id), String(open));
}

/** 位置と大きさ。覚えていないか壊れていれば null。 */
export const loadPanelBox = (id: string): PanelBox | null => load(boxKey(id), panelBoxSchema);

export function savePanelBox(id: string, box: PanelBox) {
  localStorage.setItem(boxKey(id), JSON.stringify(box));
}

/** 「カードを追加」のパネルのカードの大きさ。覚えていないか壊れていれば null。 */
export const loadTileSize = (): TileSize | null => load(TILE_SIZE_KEY, z.enum(TILE_SIZES));

export function saveTileSize(size: TileSize) {
  localStorage.setItem(TILE_SIZE_KEY, JSON.stringify(size));
}

/** 「カードを追加」のパネルのカードの並べ方。覚えていないか壊れていれば null。 */
export const loadCardSort = (): CardSort | null => load(CARD_SORT_KEY, z.enum(CARD_SORTS));

export function saveCardSort(sort: CardSort) {
  localStorage.setItem(CARD_SORT_KEY, JSON.stringify(sort));
}

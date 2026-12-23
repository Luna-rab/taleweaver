import { z } from "zod";

import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import { parseJson } from "@/lib/parse-json";

// ボードに浮かせるパネルについて、このブラウザの localStorage に覚えるもの。id はパネルごとに違う名前。

const openKey = (id: string) => `taleweaver.${id}-open`;
const boxKey = (id: string) => `taleweaver.${id}-box`;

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

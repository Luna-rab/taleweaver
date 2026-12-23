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

/** 開いているか。覚えていなければ開いておく。 */
export const loadPanelOpen = (id: string) => localStorage.getItem(openKey(id)) !== "false";

export function savePanelOpen(id: string, open: boolean) {
  localStorage.setItem(openKey(id), String(open));
}

/** 位置と大きさ。覚えていないか壊れていれば null。 */
export function loadPanelBox(id: string): PanelBox | null {
  const saved = panelBoxSchema.safeParse(parseJson(localStorage.getItem(boxKey(id)) ?? ""));
  return saved.success ? saved.data : null;
}

export function savePanelBox(id: string, box: PanelBox) {
  localStorage.setItem(boxKey(id), JSON.stringify(box));
}

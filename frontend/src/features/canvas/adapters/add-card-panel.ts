import { z } from "zod";

import { DEFAULT_BOX, type PanelBox } from "@/features/canvas/appearance/panel-box";
import { parseJson } from "@/lib/parse-json";

// 右のパネルについて、このブラウザの localStorage に覚えるもの。

const OPEN_KEY = "taleweaver.add-card-open";
const BOX_KEY = "taleweaver.add-card-box";

const panelBoxSchema = z.object({
  right: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number().nullable(),
});

/** 開いているか。覚えていなければ開いておく。 */
export const loadPanelOpen = () => localStorage.getItem(OPEN_KEY) !== "false";

export function savePanelOpen(open: boolean) {
  localStorage.setItem(OPEN_KEY, String(open));
}

/** 位置と大きさ。覚えていないか壊れていれば、既定にする。 */
export function loadPanelBox(): PanelBox {
  const saved = panelBoxSchema.safeParse(parseJson(localStorage.getItem(BOX_KEY) ?? ""));
  return saved.success ? saved.data : DEFAULT_BOX;
}

export function savePanelBox(box: PanelBox) {
  localStorage.setItem(BOX_KEY, JSON.stringify(box));
}

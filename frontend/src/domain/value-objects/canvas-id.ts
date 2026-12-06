import type { CanvasId as BackendCanvasId } from "@taleweaver/backend/api";
import { z } from "zod";

import { createBrand } from "@/lib/brand";

/** キャンバスの id。backend が振る。collab のドキュメントの名前にも使う。型は backend のもの。 */
export type CanvasId = BackendCanvasId;

export const CanvasId = createBrand<CanvasId>();

/** URL から来た文字列をキャンバスの id にする。UUID の形でなければ null。理由は parseBoardId と同じ。 */
export function parseCanvasId(value: string): CanvasId | null {
  return z.uuid().safeParse(value).success ? CanvasId(value) : null;
}

import { type Brand, createBrand } from "./utils/brand.js";

/** キャンバスの id。collab のドキュメントの名前にもこの id を使う。 */
export type CanvasId = Brand<string, "CanvasId">;

export const CanvasId = createBrand<CanvasId>();

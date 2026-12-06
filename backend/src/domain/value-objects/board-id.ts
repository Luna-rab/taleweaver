import { type Brand, createBrand } from "./utils/brand.js";

/** ボードの id。collab のドキュメントの名前には、ボードではなくキャンバスの id（CanvasId）を使う。 */
export type BoardId = Brand<string, "BoardId">;

export const BoardId = createBrand<BoardId>();

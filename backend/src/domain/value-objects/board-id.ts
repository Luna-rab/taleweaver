import { type Brand, createBrand } from "./utils/brand.js";

/** ボードの id。collab のドキュメントの名前もこの id から作る。 */
export type BoardId = Brand<string, "BoardId">;

export const BoardId = createBrand<BoardId>();

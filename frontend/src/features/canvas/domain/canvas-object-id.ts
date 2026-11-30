import { type Brand, createBrand } from "@/lib/brand";

/** キャンバスに置いたもの 1 つの id。frontend が振る。同じカードを 2 枚置くと、別の id になる。 */
export type CanvasObjectId = Brand<string, "CanvasObjectId">;

export const CanvasObjectId = createBrand<CanvasObjectId>();

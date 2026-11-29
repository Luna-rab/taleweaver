import { type Brand, createBrand } from "./utils/brand.js";
import { ensureSlug } from "./utils/source-keys.js";

/**
 * 取得元がカードの面に付ける名前つきの識別子（例: lorraine-blademaster）。
 * 取得元が id を振り直したときの照合と、カードの参照先の指定に使う。
 */
export type CardFaceSlug = Brand<string, "CardFaceSlug">;

export const CardFaceSlug = createBrand<CardFaceSlug>(ensureSlug);

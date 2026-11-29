import { type Brand, createBrand } from "./utils/brand.js";
import { ensureSourceId } from "./utils/source-keys.js";

/**
 * 取得元がエディションの面に振った id。取得元が振り直すことがあるので、こちらの id にはしない。
 * カードの面やセットの id と同じ文字列でも、別のものを指す（docs/gatcg-source.md の「id」）。
 */
export type CardEditionFaceSourceId = Brand<string, "CardEditionFaceSourceId">;

export const CardEditionFaceSourceId = createBrand<CardEditionFaceSourceId>(ensureSourceId);

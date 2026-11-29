import { type Brand, createBrand } from "./utils/brand.js";
import { ensureSourceId } from "./utils/source-keys.js";

/**
 * 取得元（api.gatcg.com）がカードの面に振った id。取得元が振り直すことがあるので、こちらの id にはしない。
 * エディションの面やセットの id と同じ文字列でも、別のものを指す（docs/gatcg-source.md の「id」）。
 */
export type CardFaceSourceId = Brand<string, "CardFaceSourceId">;

export const CardFaceSourceId = createBrand<CardFaceSourceId>(ensureSourceId);

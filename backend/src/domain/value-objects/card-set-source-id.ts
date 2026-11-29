import { type Brand, createBrand } from "./utils/brand.js";
import { ensureSourceId } from "./utils/source-keys.js";

/**
 * 取得元がセットに振った id。取得元が振り直すことがあるので、こちらの id にはしない。
 * カードの面やエディションの面の id と同じ文字列でも、別のものを指す（docs/gatcg-source.md の「id」）。
 */
export type CardSetSourceId = Brand<string, "CardSetSourceId">;

export const CardSetSourceId = createBrand<CardSetSourceId>(ensureSourceId);

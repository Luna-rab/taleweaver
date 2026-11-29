import { type Brand, createBrand } from "./utils/brand.js";
import { ensureSlug } from "./utils/source-keys.js";

/**
 * 取得元がエディションの面に付ける名前つきの識別子（例: spirit-of-fire-doa1e）。取得元が id を振り直したときの照合に使う。
 * カードの面の slug とは別の値で、多くはカードの slug に刷りの記号を足した形だが、そこからカードの slug は導けない
 * （docs/gatcg-source.md の「id」）。
 */
export type CardEditionFaceSlug = Brand<string, "CardEditionFaceSlug">;

export const CardEditionFaceSlug = createBrand<CardEditionFaceSlug>(ensureSlug);

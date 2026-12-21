import type { TFunction } from "i18next";

import { RARITY_NAMES } from "@/infrastructure/http/card-filter";

/** 取得元の大文字の値を、カードに印刷された書き方（Fire、Greater Boon）にする。 */
export const titleCase = (v: string) =>
  v.toLowerCase().replace(/(^|\s)\S/g, (head) => head.toUpperCase());

export const costTypeName = (v: string, t: TFunction) =>
  v === "none" ? t("cardFilter.noCost") : titleCase(v);

export const rarityName = (v: number) => RARITY_NAMES[v] ?? String(v);

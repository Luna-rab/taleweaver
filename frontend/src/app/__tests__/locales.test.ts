import i18n from "i18next";
import { expect, test } from "vitest";

import { LANGUAGES } from "@/lib/languages";

/** 文ごとの、キーと差し込む値。数で選ぶ形（_one・_other）は言語で違うので、1 つのキーにまとめる。 */
function shape(dictionary: object, prefix = ""): string[] {
  const lines = Object.entries(dictionary).flatMap(([key, value]: [string, string | object]) => {
    const path = `${prefix}${key.replace(/_(one|other)$/, "")}`;
    if (typeof value !== "string") return shape(value, `${path}.`);
    const variables = [...value.matchAll(/{{(.+?)}}/g)].map((m) => m[1]);
    return [`${path} ${variables.toSorted().join(" ")}`];
  });
  return [...new Set(lines)].toSorted();
}

test("どの言語も、同じキーと同じ差し込む値を持つ", () => {
  const [ja, en] = LANGUAGES.map((l) => shape(i18n.getResourceBundle(l, "translation")));

  expect(ja).toEqual(en);
});

test("枚数は、言語ごとの形と桁の区切りで書く", () => {
  const ja = i18n.getFixedT("ja");
  const en = i18n.getFixedT("en");

  expect(ja("common.cards", { count: 1234 })).toBe("1,234 枚");
  expect(en("common.cards", { count: 1 })).toBe("1 card");
  expect(en("common.cards", { count: 1234 })).toBe("1,234 cards");
});

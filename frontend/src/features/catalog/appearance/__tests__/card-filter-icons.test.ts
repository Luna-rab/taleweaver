import { expect, test } from "vitest";

import {
  costIcon,
  elementIcon,
  STAT_ICONS,
  typeIcon,
} from "@/features/catalog/appearance/card-filter-icons";
import { CHOICES } from "@/infrastructure/http/card-filter";

test("アイコンがないのは、公式にもないタイプだけ", () => {
  expect(CHOICES.element.filter((v) => elementIcon(v) === null)).toEqual([]);
  expect(CHOICES.type.filter((v) => typeIcon(v) === null)).toEqual([
    "REGALIA",
    "UNIQUE",
    "TOKEN",
    "UNLOCKABLE",
  ]);
});

test("コストの種類と数値には、どれもアイコンがある", () => {
  expect(CHOICES.costType.filter((v) => costIcon(v) === null)).toEqual(["none"]);
  expect(Object.values(STAT_ICONS)).not.toContain(undefined);
});

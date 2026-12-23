import { expect, test } from "vitest";

import { elementIcon, typeIcon } from "@/features/catalog/appearance/card-filter-icons";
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

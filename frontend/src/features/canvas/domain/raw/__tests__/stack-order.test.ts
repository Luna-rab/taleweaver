import { expect, test } from "vitest";

import { compareStackOrder, raise } from "@/features/canvas/domain/raw/stack-order";

const at = (id: string, z: number) => ({ id, z });

test("いちばん上のものより上に重ねる", () => {
  expect(raise([at("a", 0)], [at("x", 3), at("y", 7)])).toEqual([at("a", 8)]);
});

test("まとめて重ねても、その中の上下は保つ", () => {
  expect(raise([at("a", 5), at("b", 2)], [at("a", 5), at("b", 2), at("x", 3)])).toEqual([
    at("a", 7),
    at("b", 6),
  ]);
});

test("何もないキャンバスでも重ねられる", () => {
  expect(raise([at("a", 0)], [])).toEqual([at("a", 1)]);
});

test("重なり順が同じなら id の順に描く", () => {
  const sorted = [at("b", 1), at("c", 0), at("a", 1)].toSorted(compareStackOrder);

  expect(sorted.map((o) => o.id)).toEqual(["c", "a", "b"]);
});

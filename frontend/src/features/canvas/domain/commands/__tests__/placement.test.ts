import { expect, test } from "vitest";

import { alignTopLeft, avoidOverlap } from "@/features/canvas/domain/commands/placement";

const at = (x: number, y: number) => ({ position: { x, y } });

test("並びを保ったまま、全体の左上を指定した位置に合わせる", () => {
  // 左端は 1 枚目、上端は 2 枚目で決まる
  expect(alignTopLeft([at(10, 50), at(30, 20)], { x: 100, y: 200 })).toEqual([
    at(100, 230),
    at(120, 200),
  ]);
});

test("重なるものがなければ、そのまま置く", () => {
  expect(avoidOverlap([at(0, 0)], [at(5, 5)])).toEqual([at(0, 0)]);
});

test("ぴったり重なる間、右下に 24 ずつずらす", () => {
  expect(avoidOverlap([at(0, 0)], [at(0, 0), at(24, 24)])).toEqual([at(48, 48)]);
});

test("消して空いた位置には詰めて置く", () => {
  expect(avoidOverlap([at(0, 0)], [at(0, 0), at(48, 48)])).toEqual([at(24, 24)]);
});

test("まとまりのどれか 1 つでも重なれば、まとまりごとずらす", () => {
  expect(avoidOverlap([at(0, 0), at(100, 0)], [at(100, 0)])).toEqual([at(24, 24), at(124, 24)]);
});

import { expect, test } from "vitest";

import { erases, strokeFrom, strokeSize } from "@/features/canvas/domain/stroke";

test("描いた点は、太さ分の余白を空けた左上からのずれにする", () => {
  expect(
    strokeFrom(
      [
        { x: 100, y: 50 },
        { x: 120, y: 70 },
      ],
      4,
    ),
  ).toEqual({
    position: { x: 96, y: 46 },
    points: [
      [4, 4],
      [24, 24],
    ],
  });
});

test("ペンで押した強さを残し、近すぎる点を捨てる", () => {
  expect(
    strokeFrom(
      [
        { x: 0, y: 0, pressure: 0.333 },
        { x: 0.5, y: 0, pressure: 0.4 },
        { x: 5, y: 0, pressure: 0.5 },
      ],
      2,
    )?.points,
  ).toEqual([
    [2, 2, 0.33],
    [7, 2, 0.5],
  ]);
});

test("ゆっくり描いた線も、間隔が空くごとに点を残し、最後の点も残す", () => {
  const slow = Array.from({ length: 20 }, (_, i) => ({ x: i * 0.4, y: 0 }));

  expect(strokeFrom(slow, 2)?.points.map(([x]) => x)).toEqual([2, 3.2, 4.4, 5.6, 6.8, 8, 9.2, 9.6]);
});

test("点がなければ線にしない", () => {
  expect(strokeFrom([], 4)).toBeNull();
});

test("囲む四角は、右下にも太さ分の余白を空ける", () => {
  expect(
    strokeSize(
      [
        [4, 4],
        [24, 14],
      ],
      4,
    ),
  ).toEqual({ width: 28, height: 18 });
});

const line = {
  position: { x: 0, y: 0 },
  points: [
    [0, 0],
    [100, 0],
  ] as const,
  width: 4,
  // 点 (10, 10) の線にも使うので、囲む四角を広く取る
  size: { width: 104, height: 14 },
};

test("囲む四角から離れたところを通る消しゴムは、線を消さない", () => {
  expect(erases(line, { x: 0, y: 40 }, { x: 100, y: 40 }, 5)).toBe(false);
});

test("消しゴムが線をまたいで動いたら、その線を消す", () => {
  expect(erases(line, { x: 50, y: -30 }, { x: 50, y: 30 }, 5)).toBe(true);
});

test("消しゴムが線の近くを通るだけなら、太さと消しゴムの半径の内側でだけ消す", () => {
  expect(erases(line, { x: 0, y: 6 }, { x: 100, y: 6 }, 5)).toBe(true);
  expect(erases(line, { x: 0, y: 8 }, { x: 100, y: 8 }, 5)).toBe(false);
});

test("点 1 つの線も消せる", () => {
  const dot = { ...line, points: [[10, 10]] as const };
  expect(erases(dot, { x: 12, y: 10 }, { x: 12, y: 10 }, 1)).toBe(true);
});

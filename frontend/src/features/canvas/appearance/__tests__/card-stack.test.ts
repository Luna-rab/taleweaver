import { expect, test } from "vitest";

import { cardTilts } from "@/features/canvas/appearance/card-stack";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

const ids = Array.from({ length: 200 }, (_, i) => CanvasObjectId(`card-${i}`));

test("同じカードなら、いつ計算しても同じ置き方になる", () => {
  expect(cardTilts(CanvasObjectId("a"))).toEqual(cardTilts(CanvasObjectId("a")));
});

test("どのカードでも、傾きは枚数の札にかからない範囲に収まり、3 枚の傾きは 1 度以上離れる", () => {
  for (const id of ids) {
    const angles = cardTilts(id)
      .map((t) => t.rotate)
      .toSorted((a, b) => a - b);
    expect(angles).toHaveLength(3);
    expect(angles[0]).toBeGreaterThanOrEqual(-6.5);
    expect(angles[2]).toBeLessThanOrEqual(2.5);
    expect(angles[1]! - angles[0]!).toBeGreaterThanOrEqual(1);
    expect(angles[2]! - angles[1]!).toBeGreaterThanOrEqual(1);
  }
});

test("すぐ後ろに来るカードの傾く向きは、カードによって違う", () => {
  const clockwise = ids.filter((id) => cardTilts(id)[0]!.rotate > 0).length;
  // 3 つの範囲のうち 1 つが時計回りなので、200 枚なら 67 枚くらいになる
  expect(clockwise).toBeGreaterThan(40);
  expect(clockwise).toBeLessThan(95);
});

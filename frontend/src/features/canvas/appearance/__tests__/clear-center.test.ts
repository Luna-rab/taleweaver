import { describe, expect, test } from "vitest";

import { clearCenterX, clearCenterY } from "@/features/canvas/appearance/clear-center";

const canvas = { left: 200, right: 1200 };

describe("カードを置く、パネルに隠れていない範囲の中央", () => {
  test("パネルがなければ、全体の中央", () => {
    expect(clearCenterX(canvas, [])).toBe(700);
  });

  test("パネルの左と右のうち、広い方の中央", () => {
    expect(clearCenterX(canvas, [{ left: 800, right: 1100 }])).toBe(500);
    expect(clearCenterX(canvas, [{ left: 300, right: 600 }])).toBe(900);
  });

  test("離れた 2 枚の間がいちばん広ければ、その中央", () => {
    const panels = [
      { left: 900, right: 1190 },
      { left: 210, right: 500 },
    ];
    expect(clearCenterX(canvas, panels)).toBe(700);
  });

  test("重なった 2 枚は、合わせて 1 枚とみなす", () => {
    const panels = [
      { left: 700, right: 1000 },
      { left: 800, right: 1190 },
    ];
    expect(clearCenterX(canvas, panels)).toBe(450);
  });

  test("ほとんどを覆われていれば、全体の中央", () => {
    expect(clearCenterX(canvas, [{ left: 210, right: 1190 }])).toBe(700);
  });

  test("下から出たシートがあれば、その上の中央", () => {
    const phone = { left: 8, right: 382, top: 48, bottom: 848 };
    const sheet = { left: 0, right: 390, bottom: 856 };
    expect(clearCenterY(phone, [])).toBe(448);
    expect(clearCenterY(phone, [{ ...sheet, top: 348 }])).toBe(198);
    // シートがほとんどを覆うなら、全体の中央
    expect(clearCenterY(phone, [{ ...sheet, top: 96 }])).toBe(448);
    // 横幅いっぱいに広がらない浮動パネルは、縦の中央に関わらない
    expect(clearCenterY(phone, [{ ...sheet, left: 100, top: 348 }])).toBe(448);
  });
});

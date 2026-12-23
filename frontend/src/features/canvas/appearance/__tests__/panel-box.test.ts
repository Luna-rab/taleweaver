import { describe, expect, test } from "vitest";

import {
  asideSide,
  clearCenterX,
  DEFAULT_BOX,
  moveBox,
  placeBox,
  resizeBox,
} from "@/features/canvas/appearance/panel-box";

const area = { width: 1200, height: 800 };
const box = { right: 100, top: 100, width: 400, height: 500 };

describe("画面に収める", () => {
  test("高さを決めていなければ、下の端まで伸ばす", () => {
    expect(placeBox(DEFAULT_BOX, area)).toEqual({ right: 16, top: 16, width: 336, height: 768 });
  });

  test("決めた位置が画面の外になったら、画面の中に戻す", () => {
    const placed = placeBox({ ...box, right: 900 }, { width: 700, height: 800 });
    expect(placed.right + placed.width).toBe(692);
  });

  test("画面がパネルの最小より小さくても、上と右の端は画面の中に残す", () => {
    expect(placeBox(box, { width: 200, height: 100 })).toMatchObject({ right: 8, top: 8 });
  });
});

describe("動かす", () => {
  test("動かした分だけ位置が変わり、大きさは変わらない", () => {
    expect(moveBox(box, area, -50, 30)).toEqual({ ...box, right: 150, top: 130 });
  });

  test("画面の端で止まる", () => {
    expect(moveBox(box, area, 5000, -5000)).toEqual({ ...box, right: 8, top: 8 });
  });

  test("下へ動かして縮んだ高さは、上へ戻すと元に戻る", () => {
    const low = moveBox(box, area, 0, 300);
    expect(placeBox(low, area).height).toBe(392);
    expect(placeBox(moveBox(low, area, 0, -300), area)).toEqual(box);
  });
});

describe("大きさを変える", () => {
  const edgesOf = (b: typeof box) => ({
    left: area.width - b.right - b.width,
    right: area.width - b.right,
    top: b.top,
    bottom: b.top + b.height,
  });
  const before = edgesOf(box);
  const resized = (...args: [Parameters<typeof resizeBox>[2], number, number]) =>
    edgesOf(placeBox(resizeBox(box, area, ...args), area) as typeof box);

  test("つかんだ縁だけが動く", () => {
    expect(resized(["left"], -40, 25)).toEqual({ ...before, left: before.left - 40 });
    expect(resized(["right"], 40, 25)).toEqual({ ...before, right: before.right + 40 });
    expect(resized(["top"], 40, 25)).toEqual({ ...before, top: before.top + 25 });
    expect(resized(["bottom", "left"], 40, 25)).toEqual({
      ...before,
      left: before.left + 40,
      bottom: before.bottom + 25,
    });
  });

  test("最小まで縮めても、反対の縁は動かない", () => {
    expect(resized(["right"], -5000, 0).left).toBe(before.left);
    expect(resized(["top"], 0, 5000).bottom).toBe(before.bottom);
  });

  test("幅だけを変えたら、高さは下の端まで伸ばしたままにする", () => {
    expect(resizeBox(DEFAULT_BOX, area, ["left"], -40, 0)).toEqual({ ...DEFAULT_BOX, width: 376 });
  });
});

test("条件の板は左に開き、入らなければ右、どちらにも入らなければかぶせる", () => {
  expect(asideSide(placeBox(DEFAULT_BOX, area), area)).toBe("left");
  expect(asideSide(placeBox({ ...DEFAULT_BOX, right: 5000 }, area), area)).toBe("right");
  const narrow = { width: 390, height: 700 };
  expect(asideSide(placeBox(DEFAULT_BOX, narrow), narrow)).toBe("over");
});

test("カードは、パネルの左と右のうち広い方の中央に置く", () => {
  const canvas = { left: 200, right: 1200 };
  expect(clearCenterX(canvas, { left: 800, right: 1100 })).toBe(500);
  expect(clearCenterX(canvas, { left: 300, right: 600 })).toBe(900);
  expect(clearCenterX(canvas, { left: 210, right: 1190 })).toBe(700);
});

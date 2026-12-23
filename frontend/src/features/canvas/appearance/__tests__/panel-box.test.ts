import { describe, expect, test } from "vitest";

import { moveBox, placeBox, resizeBox } from "@/features/canvas/appearance/panel-box";

const area = { width: 1200, height: 800 };
const minSize = { width: 280, height: 240 };
const limits = { area, minSize };
const box = { right: 100, top: 100, width: 400, height: 500 };
/** 高さを決めていないパネル。 */
const tall = { right: 16, top: 16, width: 336, height: null };

describe("画面に収める", () => {
  test("高さを決めていなければ、下の端まで伸ばす", () => {
    expect(placeBox(tall, limits)).toEqual({ ...tall, height: 768 });
  });

  test("下の端まで伸ばすパネルが道具のトレイの上に来るなら、トレイの手前で止める", () => {
    expect(placeBox({ ...tall, right: 360 }, limits).height).toBe(720);
    // トレイの左へ抜けたら、また下の端まで伸ばす
    expect(placeBox({ ...tall, right: 800 }, limits).height).toBe(768);
  });

  test("決めた位置が画面の外になったら、画面の中に戻す", () => {
    const placed = placeBox({ ...box, right: 900 }, { area: { width: 700, height: 800 }, minSize });
    expect(placed.right + placed.width).toBe(692);
  });

  test("画面がパネルの最小より小さくても、上と右の端は画面の中に残す", () => {
    const small = { area: { width: 200, height: 100 }, minSize };
    expect(placeBox(box, small)).toMatchObject({ right: 8, top: 8 });
  });
});

describe("動かす", () => {
  test("動かした分だけ位置が変わり、大きさは変わらない", () => {
    expect(moveBox(box, limits, -50, 30)).toEqual({ ...box, right: 150, top: 130 });
  });

  test("画面の端で止まる", () => {
    expect(moveBox(box, limits, 5000, -5000)).toEqual({ ...box, right: 8, top: 8 });
  });

  test("下へ動かして縮んだ高さは、上へ戻すと元に戻る", () => {
    const low = moveBox(box, limits, 0, 300);
    expect(placeBox(low, limits).height).toBe(392);
    expect(placeBox(moveBox(low, limits, 0, -300), limits)).toEqual(box);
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
    edgesOf(placeBox(resizeBox(box, limits, ...args), limits));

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
    expect(resizeBox(tall, limits, ["left"], -40, 0)).toEqual({ ...tall, width: 376 });
  });
});

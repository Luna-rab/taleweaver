import { describe, expect, test } from "vitest";

import {
  card,
  drawn,
  id,
  newIds,
  pile,
  raw,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import {
  decrease,
  drop,
  gather,
  gatherable,
  increase,
} from "@/features/canvas/domain/commands/pile";
import { PILE_STEP } from "@/features/canvas/domain/layout";
import { applyChange, noChange } from "@/features/canvas/domain/raw/change";

describe("落とす", () => {
  test("同じカードの上に落としても束にせず、重ねて置くだけにする", () => {
    const before = raw(
      card("a", { x: 50, z: 1, cardId: "x" }),
      card("b", { x: 200, z: 2, cardId: "x" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 210, y: 5 } }],
      { x: 260, y: 50 },
      new Set(),
    );

    expect(drawn(before, change)).toEqual(["b", "a"]);
    expect(applyChange(before, change).objects.find((o) => o.id === "a")?.position).toEqual({
      x: 210,
      y: 5,
    });
  });

  test("束の上に落としても、束には入れない", () => {
    const before = raw(
      pile("p", { z: 5 }),
      card("a", { z: 1, pile: "p", cardId: "x" }),
      card("b", { z: 2, pile: "p", cardId: "x" }),
      card("c", { x: 300, z: 6, cardId: "x" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("c"), to: { x: 0, y: 0 } }],
      { x: 50, y: 50 },
      new Set(),
    );

    expect(drawn(before, change)).toEqual([["a", "b"], "c"]);
  });

  test("開いた束の中のカードを外に落とすと、束から出る。残りが 1 枚なら束は解ける", () => {
    const before = raw(
      pile("p", { x: 10, y: 20, z: 1 }),
      card("a", { z: 1, pile: "p", cardId: "x" }),
      card("b", { z: 2, pile: "p", cardId: "x" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("b"), to: { x: 500, y: 0 } }],
      { x: 550, y: 50 },
      new Set(),
    );

    expect(drawn(before, change)).toEqual(["a", "b"]);
    const after = applyChange(before, change);
    expect(after.objects.find((o) => o.id === "a")?.position).toEqual({ x: 10, y: 20 });
    expect(after.objects.some((o) => o.id === "p")).toBe(false);
  });

  test("開いた束の中のカードを同じ束の上に落としても、何も変えない", () => {
    const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" }));

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 0, y: 40 } }],
      { x: 50, y: 50 },
      new Set(),
    );

    expect(change).toEqual(noChange);
  });

  test("落とさなかったものには触れない", () => {
    const before = raw(
      card("a", { z: 1 }),
      card("b", { x: 200, z: 2 }),
      card("c", { x: 400, z: 3 }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 200, y: 0 } }],
      { x: 250, y: 50 },
      new Set(),
    );

    expect(applyChange(before, change).objects.find((o) => o.id === "c")).toEqual(
      before.objects[2],
    );
  });
});

describe("まとめる", () => {
  test("選んだ同じカードと束を、いちばん下のものの位置に、描いている順で 1 つの束にする", () => {
    const before = raw(
      card("a", { x: 300, z: 3, cardId: "x" }),
      card("b", { x: 100, z: 1, cardId: "x" }),
      pile("p", { x: 200, z: 2 }),
      card("c", { pile: "p", cardId: "x" }),
      card("d", { z: 1, pile: "p", cardId: "x" }),
      card("e", { x: 900, z: 4 }),
    );

    const change = gather(before, emptyCatalog, [id("a"), id("b"), id("p")], newIds());

    // まとめた束は、置いたものとしていちばん上に重なる
    expect(drawn(before, change)).toEqual(["e", ["b", "c", "d", "a"]]);
    expect(applyChange(before, change).objects.find((o) => o.id === "p1")?.position).toEqual({
      x: 100,
      y: 0,
    });
  });

  test("違うカードが混ざっていたら、まとめない", () => {
    const before = raw(card("a", { cardId: "x" }), card("b", { x: 300, cardId: "y" }));
    const canvas = interpretCanvas(before, emptyCatalog);

    expect(gatherable(canvas, [id("a"), id("b")])).toEqual([]);
    expect(gather(before, emptyCatalog, [id("a"), id("b")])).toEqual(noChange);
  });

  test("まとめるものが 1 つなら、まとめない", () => {
    const before = raw(card("a", { cardId: "x" }), card("b", { x: 300, cardId: "x" }));

    expect(gather(before, emptyCatalog, [id("a")])).toEqual(noChange);
  });
});

describe("枚数を増やす・減らす", () => {
  test("カードに足すと、そのカードの上に同じカードを重ねて 2 枚の束にする", () => {
    const before = raw(card("a", { x: 10, y: 20, z: 1, cardId: "x" }), card("b", { x: 500, z: 2 }));

    const change = increase(before, emptyCatalog, id("a"), newIds());

    // 足したカード（p1）は束（p2）のいちばん上に重なり、束は置いたものとしていちばん上に重なる
    expect(drawn(before, change)).toEqual(["b", ["a", "p1"]]);
    const after = applyChange(before, change);
    expect(after.objects.find((o) => o.id === "p1")).toMatchObject({
      cardId: "card-x",
      position: { x: 10, y: 20 + PILE_STEP },
    });
    expect(after.objects.find((o) => o.id === "p2")?.position).toEqual({ x: 10, y: 20 });
  });

  test("束に足すと、いちばん上のカードと同じカードを束のいちばん上に重ねる", () => {
    const before = raw(
      pile("p"),
      card("a", { z: 1, pile: "p", cardId: "x" }),
      card("b", { z: 2, pile: "p", cardId: "x" }),
    );

    const change = increase(before, emptyCatalog, id("p"), newIds());

    expect(drawn(before, change)).toEqual([["a", "b", "p1"]]);
    expect(applyChange(before, change).objects.find((o) => o.id === "p1")).toMatchObject({
      cardId: "card-x",
    });
  });

  test("束から減らすと、いちばん上のカードを除く", () => {
    const before = raw(
      pile("p"),
      card("a", { z: 1, pile: "p", cardId: "x" }),
      card("b", { z: 2, pile: "p", cardId: "x" }),
      card("c", { z: 3, pile: "p", cardId: "x" }),
    );

    const change = decrease(before, emptyCatalog, id("p"));

    expect(drawn(before, change)).toEqual([["a", "b"]]);
    expect(change.remove).toContain(id("c"));
  });

  test("2 枚の束から減らすと、残りの 1 枚は束のあった場所のカードになる", () => {
    const before = raw(
      card("x", { x: 500, z: 1 }),
      pile("p", { x: 10, y: 20, z: 2 }),
      card("a", { z: 1, pile: "p", cardId: "x" }),
      card("b", { z: 2, pile: "p", cardId: "x" }),
    );

    const change = decrease(before, emptyCatalog, id("p"));

    expect(drawn(before, change)).toEqual(["x", "a"]);
    const after = applyChange(before, change);
    expect(after.objects.find((o) => o.id === "a")?.position).toEqual({ x: 10, y: 20 });
    expect(after.objects.some((o) => o.id === "p")).toBe(false);
  });

  test("1 枚のカードは減らさない", () => {
    const before = raw(card("a"));

    expect(decrease(before, emptyCatalog, id("a"))).toEqual(noChange);
  });

  test("1 枚だけの束（同時に＋を押すと残る）も、最後の 1 枚は減らさない", () => {
    const before = raw(pile("p"), card("a", { pile: "p" }));

    expect(decrease(before, emptyCatalog, id("p"))).toEqual(noChange);
  });
});

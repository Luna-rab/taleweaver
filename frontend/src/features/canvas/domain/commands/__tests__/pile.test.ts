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
import { dissolve, drop, dropTargetAt, gather } from "@/features/canvas/domain/commands/pile";
import { PILE_STEP } from "@/features/canvas/domain/layout";
import { applyChange } from "@/features/canvas/domain/raw/change";

describe("落とす", () => {
  test("カードをカードの上に落とすと、2 枚の束になり、落としたカードが上に来る", () => {
    const before = raw(
      card("a", { x: 50, z: 1 }),
      card("b", { x: 200, z: 2 }),
      card("c", { z: 3 }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 210, y: 5 } }],
      { x: 260, y: 50 },
      id("b"),
      new Set(),
      newIds(),
    );

    expect(drawn(before, change)).toEqual(["c", ["b", "a"]]);
    const after = applyChange(before, change);
    expect(after.objects.find((o) => o.id === "p1")?.position).toEqual({ x: 200, y: 0 });
    expect(after.objects.find((o) => o.id === "a")?.position).toEqual({ x: 200, y: PILE_STEP });
  });

  test("束の上に落とすと、束のいちばん上に入る", () => {
    const before = raw(
      pile("p", { z: 5 }),
      card("a", { z: 1, pile: "p" }),
      card("b", { z: 2, pile: "p" }),
      card("c", { x: 300, z: 6 }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("c"), to: { x: 0, y: 0 } }],
      { x: 50, y: 50 },
      id("p"),
      new Set(),
    );

    expect(drawn(before, change)).toEqual([["a", "b", "c"]]);
  });

  test("ほかの人がドラッグしているものが上にあっても見ず、その下の相手と束にする", () => {
    // c は Yjs の上では b に重なっているが、ほかの人がドラッグしていて、見えている位置は別の場所
    const before = raw(
      card("a", { x: 500, z: 1 }),
      card("b", { x: 200, z: 2 }),
      card("c", { x: 200, z: 3 }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 210, y: 5 } }],
      { x: 260, y: 50 },
      id("b"),
      new Set([id("c")]),
      newIds(),
    );

    expect(drawn(before, change)).toEqual(["c", ["b", "a"]]);
  });

  test("束にしてよいと決まっていない相手の上に落とすと、重ねて置くだけにする", () => {
    const before = raw(card("a", { x: 50, z: 1 }), card("b", { x: 200, z: 2 }));

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 210, y: 5 } }],
      { x: 260, y: 50 },
      null,
      new Set(),
    );

    expect(drawn(before, change)).toEqual(["b", "a"]);
    expect(applyChange(before, change).objects.find((o) => o.id === "a")?.position).toEqual({
      x: 210,
      y: 5,
    });
  });

  test("束を束の上に落とすと、中のカードを相手の上に入れ、落とした束はなくなる", () => {
    const before = raw(
      pile("p", { z: 1 }),
      card("a", { z: 1, pile: "p" }),
      card("b", { z: 2, pile: "p" }),
      pile("q", { x: 300, z: 2 }),
      card("c", { z: 1, pile: "q" }),
      card("d", { z: 2, pile: "q" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("q"), to: { x: 0, y: 0 } }],
      { x: 50, y: 50 },
      id("p"),
      new Set(),
    );

    expect(drawn(before, change)).toEqual([["a", "b", "c", "d"]]);
    expect(change.remove).toEqual([id("q")]);
  });

  test("束の中のカードを外に落とすと、束から出る。残りが 1 枚なら束は解ける", () => {
    const before = raw(
      pile("p", { x: 10, y: 20, z: 1 }),
      card("a", { z: 1, pile: "p" }),
      card("b", { z: 2, pile: "p" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("b"), to: { x: 500, y: 0 } }],
      { x: 550, y: 50 },
      null,
      new Set(),
    );

    expect(drawn(before, change)).toEqual(["a", "b"]);
    const after = applyChange(before, change);
    expect(after.objects.find((o) => o.id === "a")?.position).toEqual({ x: 10, y: 20 });
    expect(after.objects.some((o) => o.id === "p")).toBe(false);
  });

  test("束の中のカードを同じ束の上に落としても、何も変えない", () => {
    const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" }));

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("a"), to: { x: 0, y: 40 } }],
      { x: 50, y: 50 },
      null,
      new Set(),
    );

    expect(change).toEqual({ add: [], update: [], remove: [] });
  });

  test("束になる相手は、離す位置にあるもののうち、いちばん上のもの。同じ束の上なら相手はない", () => {
    const canvas = interpretCanvas(
      raw(
        card("a", { z: 1 }),
        card("b", { x: 100, z: 2 }),
        pile("p", { x: 400, z: 3 }),
        card("c", { pile: "p" }),
        card("d", { z: 1, pile: "p" }),
      ),
      emptyCatalog,
    );

    expect(dropTargetAt(canvas, [id("d")], { x: 120, y: 50 }, new Set())?.id).toBe("b");
    expect(dropTargetAt(canvas, [id("b")], { x: 120, y: 50 }, new Set())?.id).toBe("a");
    expect(dropTargetAt(canvas, [id("d")], { x: 450, y: 50 }, new Set())).toBeUndefined();
    expect(dropTargetAt(canvas, [id("a")], { x: 900, y: 50 }, new Set())).toBeUndefined();

    // ほかの人がドラッグしている b は見ず、その下の a を相手にする
    expect(dropTargetAt(canvas, [id("d")], { x: 120, y: 50 }, new Set([id("b")]))?.id).toBe("a");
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
      id("b"),
      new Set(),
      newIds(),
    );

    expect(applyChange(before, change).objects.find((o) => o.id === "c")).toEqual(
      before.objects[2],
    );
  });
});

describe("まとめる", () => {
  test("選んだカードと束を、いちばん下のものの位置に、描いている順で 1 つの束にする", () => {
    const before = raw(
      card("a", { x: 300, z: 3 }),
      card("b", { x: 100, z: 1 }),
      pile("p", { x: 200, z: 2 }),
      card("c", { pile: "p" }),
      card("d", { z: 1, pile: "p" }),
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

  test("まとめるものが 1 つなら何もしない", () => {
    const before = raw(card("a"), card("b", { x: 300 }));

    expect(gather(before, emptyCatalog, [id("a")])).toEqual({ add: [], update: [], remove: [] });
  });
});

test("束を解くと、中のカードは描いていた位置と上下のまま、ばらばらになる", () => {
  const before = raw(
    pile("p", { x: 10, y: 10, z: 3 }),
    card("a", { z: 9, pile: "p" }),
    card("b", { z: 4, pile: "p" }),
    card("c", { x: 500, z: 1 }),
  );

  const change = dissolve(before, emptyCatalog, [id("p")]);

  expect(drawn(before, change)).toEqual(["c", "b", "a"]);
  expect(applyChange(before, change).objects.map((o) => o.position)).toEqual([
    { x: 10, y: 10 + PILE_STEP },
    { x: 10, y: 10 },
    { x: 500, y: 0 },
  ]);
});

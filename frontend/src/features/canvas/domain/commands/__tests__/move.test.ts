import { describe, expect, test } from "vitest";

import {
  card,
  drawn,
  emptyCatalog,
  frame,
  framed,
  id,
  pile,
  raw,
  stroke,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { drop, move } from "@/features/canvas/domain/commands/move";
import { CARD_WIDTH, FRAME_GAP, FRAME_HEADER, PILE_STEP } from "@/features/canvas/domain/layout";
import { applyChange, noChange } from "@/features/canvas/domain/raw/change";

const after = (before: ReturnType<typeof raw>, change: Parameters<typeof applyChange>[1]) =>
  interpretCanvas(applyChange(before, change), emptyCatalog);

describe("動かす", () => {
  test("枠を動かすと、中のものも一緒に動き、position を並べた位置に書き直す。枠の中のものが一緒に選ばれていても枠から出さない", () => {
    const before = raw(frame("f"), card("a", { frame: "f" }), card("b", { x: 999, frame: "f" }));

    const change = move(before, emptyCatalog, [
      { id: id("f"), to: { x: 100, y: 100 } },
      { id: id("a"), to: { x: 500, y: 500 } },
    ]);

    const moved = applyChange(before, change);
    expect(framed(before, change)).toEqual({ f: [id("a"), id("b")] });
    const inFrame = { x: 100 + FRAME_GAP, y: 100 + FRAME_HEADER + FRAME_GAP };
    expect(moved.objects.map((o) => o.position)).toEqual([
      { x: 100, y: 100 },
      inFrame,
      { x: inFrame.x + CARD_WIDTH + FRAME_GAP, y: inFrame.y },
    ]);
  });

  test("束を動かすと、中のカードの position も描いている位置に書き直す", () => {
    const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" }));

    const moved = applyChange(
      before,
      move(before, emptyCatalog, [{ id: id("p"), to: { x: 100, y: 100 } }]),
    );

    expect(moved.objects.map((o) => o.position)).toEqual([
      { x: 100, y: 100 },
      { x: 100, y: 100 },
      { x: 100, y: 100 + PILE_STEP },
    ]);
  });

  test("線を動かすと、位置と重なり順だけが変わる", () => {
    const before = raw(stroke("s"), stroke("u", { z: 1 }));
    const change = move(before, emptyCatalog, [{ id: id("s"), to: { x: 50, y: 60 } }]);

    expect(applyChange(before, change).objects).toEqual([
      { ...stroke("s"), position: { x: 50, y: 60 }, z: 2 },
      stroke("u", { z: 1 }),
    ]);
    expect(after(before, change).drawings.map((d) => d.id)).toEqual([id("u"), id("s")]);
  });
});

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
    const dropped = applyChange(before, change);
    expect(dropped.objects.find((o) => o.id === "a")?.position).toEqual({ x: 10, y: 20 });
    expect(dropped.objects.some((o) => o.id === "p")).toBe(false);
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

  test("線をカードと一緒に枠の上で離すと、カードだけが枠に入り、線は離した位置に動く", () => {
    const before = raw(frame("f"), card("a", { x: 1000 }), stroke("s", { x: 1000 }));
    const change = drop(
      before,
      emptyCatalog,
      [
        { id: id("a"), to: { x: 10, y: 40 } },
        { id: id("s"), to: { x: 20, y: 50 } },
      ],
      { x: 20, y: 50 },
      new Set(),
    );
    const canvas = after(before, change);

    expect(canvas.frames[0]?.members).toEqual([id("a")]);
    expect(canvas.drawings[0]?.position).toEqual({ x: 20, y: 50 });
  });
});

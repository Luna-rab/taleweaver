import { describe, expect, test } from "vitest";

import {
  card,
  frame,
  framed,
  id,
  newIds,
  pile,
  raw,
  catalogOf,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { renameFrame, setFrameColumns, sortFrame } from "@/features/canvas/domain/commands/frame";
import { drop, dropPreview } from "@/features/canvas/domain/commands/move";
import { increase } from "@/features/canvas/domain/commands/pile";
import { CARD_HEIGHT, CARD_WIDTH, FRAME_GAP, FRAME_HEADER } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { applyChange, type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/** a・b・c が並んだ枠 f と、枠の外の x。 */
const board = () =>
  raw(
    frame("f"),
    card("a", { z: 1, frame: "f" }),
    card("b", { z: 2, frame: "f" }),
    card("c", { z: 3, frame: "f" }),
    card("x", { x: 2000, z: 4 }),
  );

const nothingLocked = new Set<never>();

/** 枠が (0, 0) にあるときの、1 行目の左から column 番目のマスの左上から、横に dx ずらした位置。 */
const cell = (column: number, dx = 0) => ({
  x: FRAME_GAP + column * (CARD_WIDTH + FRAME_GAP) + dx,
  y: FRAME_HEADER + FRAME_GAP,
});

/** name のカードを、左上が at に来るようにつかんで離す。 */
const dropAt = (before: RawCanvas, name: string, at: Position, catalog = emptyCatalog) =>
  drop(before, catalog, [{ id: id(name), to: at }], { x: at.x + 20, y: at.y + 20 }, nothingLocked);

/** 隣のカードの中心まで、端が届くのに動かす距離。 */
const toNeighbourCenter = FRAME_GAP + CARD_WIDTH / 2;

/** board の枠を名前順にしたもの。名前順では b・c・a と並び、x は b と c の間に入る。 */
const nameBoard = () =>
  raw(
    frame("f", { sort: "name" }),
    card("a", { z: 1, frame: "f" }),
    card("b", { z: 2, frame: "f" }),
    card("c", { z: 3, frame: "f" }),
    card("x", { x: 2000, z: 4 }),
  );
const catalog = catalogOf({
  "card-a": "Cherry",
  "card-b": "Apple",
  "card-c": "Banana",
  "card-x": "Avocado",
});

const sortOf = (before: RawCanvas, change: CanvasChange) =>
  interpretCanvas(applyChange(before, change), catalog).frames[0].sort;

describe("名前順の枠に離す", () => {
  test("外から入れたものは、離した位置によらず名前の位置に入り、名前順のまま", () => {
    const before = nameBoard();

    const change = dropAt(before, "x", cell(2, 20), catalog);

    expect(framed(before, change, catalog)).toEqual({ f: ["b", "x", "c", "a"] });
    expect(sortOf(before, change)).toBe("name");
  });

  test("中のものを手で並べ替えると、並べ替えた後の並びのまま手で並べた順になる", () => {
    const before = nameBoard();

    const change = dropAt(before, "a", cell(0, -20), catalog);

    // 名前がなくても、書いた z だけで同じ並びになる
    expect(framed(before, change)).toEqual({ f: ["a", "b", "c"] });
    expect(sortOf(before, change)).toBe("custom");
  });

  test("中のものと外のものを一緒に入れても、中のものの並びが変わらなければ名前順のまま", () => {
    const before = nameBoard();

    // 中の a を元の場所に、外の x をその右に一緒に離す
    const change = drop(
      before,
      catalog,
      [
        { id: id("a"), to: cell(2) },
        { id: id("x"), to: cell(3) },
      ],
      { x: cell(2).x + 20, y: cell(2).y + 20 },
      nothingLocked,
    );

    expect(sortOf(before, change)).toBe("name");
    expect(framed(before, change, catalog)).toEqual({ f: ["b", "x", "c", "a"] });
  });

  test("中のものを元の場所に離しても、名前順のまま", () => {
    const before = nameBoard();

    expect(sortOf(before, dropAt(before, "a", cell(2), catalog))).toBe("name");
  });
});

describe("離したものを枠に入れる", () => {
  test("枠の外から入れると、カードの中心に近いマスの間に入る", () => {
    const before = board();

    expect(framed(before, dropAt(before, "x", cell(1, -20)))).toEqual({ f: ["a", "x", "b", "c"] });
    expect(framed(before, dropAt(before, "x", cell(1, 20)))).toEqual({ f: ["a", "b", "x", "c"] });
    expect(framed(before, dropAt(before, "x", cell(2, 20)))).toEqual({ f: ["a", "b", "c", "x"] });
  });

  test("枠の中で右へ動かすと、後ろのカードに半分より多く重ねたところで入れ替わる", () => {
    const before = board();

    expect(framed(before, dropAt(before, "a", cell(0, toNeighbourCenter - 1)))).toEqual({
      f: ["a", "b", "c"],
    });
    expect(framed(before, dropAt(before, "a", cell(0, toNeighbourCenter + 1)))).toEqual({
      f: ["b", "a", "c"],
    });
  });

  test("枠の中で左へ動かすと、前のカードに半分より多く重ねたところで入れ替わる", () => {
    const before = board();

    expect(framed(before, dropAt(before, "c", cell(2, -toNeighbourCenter + 1)))).toEqual({
      f: ["a", "b", "c"],
    });
    expect(framed(before, dropAt(before, "c", cell(2, -toNeighbourCenter - 1)))).toEqual({
      f: ["a", "c", "b"],
    });
  });

  test("入れ替わった後に戻すときは、入れ替わって描かれている相手に (半分 - 隙間) より多く重ねたところで戻る", () => {
    const before = board();

    // a と入れ替わった b は 1 マス目に描かれている。a がそこに (半分 - 隙間) より多く重なると、元の並びになる
    const back = CARD_WIDTH / 2 + FRAME_GAP;
    expect(framed(before, dropAt(before, "a", cell(0, back + 1)))).toEqual({
      f: ["b", "a", "c"],
    });
    expect(framed(before, dropAt(before, "a", cell(0, back - 1)))).toEqual({
      f: ["a", "b", "c"],
    });
  });

  test("ドラッグしている間は、離したときの並びと枠の大きさを先に読める", () => {
    const before = board();

    const at = cell(1, 20);
    const preview = dropPreview(
      before,
      emptyCatalog,
      [{ id: id("x"), to: at }],
      { x: at.x + 20, y: at.y + 20 },
      nothingLocked,
    );

    const [f] = preview.frames;
    expect(f.members).toEqual([id("a"), id("b"), id("x"), id("c")]);
    expect(f.size.width).toBe(4 * CARD_WIDTH + 5 * FRAME_GAP);
  });

  test("枠をカードの上に落としても、枠を動かす", () => {
    const before = raw(frame("f", { x: 2000 }), card("x"));

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("f"), to: { x: 0, y: 0 } }],
      { x: 50, y: 20 },
      nothingLocked,
    );

    expect(applyChange(before, change).objects.find((o) => o.id === "f")?.position).toEqual({
      x: 0,
      y: 0,
    });
  });

  test("枠の外に落とすと、枠から出して落とした位置に置く", () => {
    const before = board();

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("b"), to: { x: 3000, y: 0 } }],
      { x: 3050, y: 50 },
      nothingLocked,
    );

    expect(framed(before, change)).toEqual({ f: ["a", "c"] });
    expect(applyChange(before, change).objects.find((o) => o.id === "b")).toMatchObject({
      position: { x: 3000, y: 0 },
      frame: null,
    });
  });

  test("枠の中のカードの枚数を増やすと、そのカードのいたマスに束を作る", () => {
    const before = board();

    // 足したカードが p1、作った束が p2
    const change = increase(before, emptyCatalog, id("b"), newIds());

    expect(framed(before, change)).toEqual({ f: ["a", "p2", "c"] });
  });

  test("束の中のカードを出して 1 枚になった束は、枠の中の束のいたマスで、ただのカードに戻る", () => {
    const before = raw(
      frame("f"),
      card("a", { z: 1, frame: "f" }),
      pile("p", { z: 2, frame: "f" }),
      card("p-bottom", { pile: "p" }),
      card("p-top", { z: 1, pile: "p" }),
      card("c", { z: 3, frame: "f" }),
    );

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("p-top"), to: { x: 3000, y: 0 } }],
      { x: 3050, y: 50 },
      nothingLocked,
    );

    expect(framed(before, change)).toEqual({ f: ["a", "p-bottom", "c"] });
  });

  test("枠は枠に入れず、落とした位置に動かす", () => {
    const before = raw(frame("f"), frame("g", { x: 2000 }));

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("g"), to: cell(0, 10) }],
      cell(0, 10),
      nothingLocked,
    );

    expect(applyChange(before, change).objects.find((o) => o.id === "g")?.position).toEqual(
      cell(0, 10),
    );
  });

  test("ほかの人がドラッグしている枠には入れない", () => {
    const before = board();

    const change = drop(
      before,
      emptyCatalog,
      [{ id: id("x"), to: cell(1, 10) }],
      cell(1, 10),
      new Set([id("f")]),
    );

    expect(framed(before, change)).toEqual({ f: ["a", "b", "c"] });
  });
});

describe("枠の設定を変える", () => {
  test("名前順から手で並べた順に戻すと、今見えている名前の並びのまま手で並べた順にする", () => {
    const before = raw(
      frame("f", { sort: "name" }),
      card("a", { z: 1, frame: "f" }),
      card("b", { z: 2, frame: "f" }),
    );
    const names = catalogOf({ "card-a": "Zephyr", "card-b": "Acerbica" });
    expect(framed(before, noChange, names)).toEqual({ f: [id("b"), id("a")] });

    const change = sortFrame(before, names, id("f"), "custom");

    // 名前がなくても、書いた z だけで同じ並びになる
    expect(framed(before, change)).toEqual({ f: [id("b"), id("a")] });
  });

  test("横の枚数を変えると、中のものの position も並べ直した位置に書き直す", () => {
    const before = raw(frame("f"), card("a", { frame: "f" }), card("b", { z: 1, frame: "f" }));

    const after = applyChange(before, setFrameColumns(before, emptyCatalog, id("f"), 1));

    expect(after.objects.find((o) => o.id === id("b"))?.position).toEqual({
      x: FRAME_GAP,
      y: FRAME_HEADER + 2 * FRAME_GAP + CARD_HEIGHT,
    });
  });

  test("横の枚数を今と同じ数にしても、何も書かない", () => {
    const before = raw(frame("f", { columns: 3 }), card("a", { x: 999, frame: "f" }));

    expect(setFrameColumns(before, emptyCatalog, id("f"), 3)).toEqual(noChange);
  });

  test("枠の名前は前後の空白を除いて書き、空白だけなら変えない", () => {
    expect(renameFrame(id("f"), "  メイン ").update).toEqual([
      { id: id("f"), kind: "frame", name: "メイン" },
    ]);
    expect(renameFrame(id("f"), "  ")).toEqual(noChange);
  });
});

import { expect, test } from "vitest";

import {
  card,
  frame,
  id,
  pile,
  raw,
  catalogOf,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  FRAME_GAP,
  FRAME_HEADER,
  PILE_STEP,
} from "@/features/canvas/domain/layout";

/** 枠が (0, 0) にあるときの、左から column 番目、上の行の高さが rowTops の行のマスの位置。 */
const cell = (column: number, top = 0) => ({
  x: FRAME_GAP + column * (CARD_WIDTH + FRAME_GAP),
  y: FRAME_HEADER + FRAME_GAP + top,
});

const COLUMNS = 6;

test("枠の中のものは、z の順に左から並べ、columns 個で次の行に送る。行の高さは束に合わせる", () => {
  const names = Array.from({ length: COLUMNS }, (_, i) => `c${i}`);
  const canvas = interpretCanvas(
    {
      objects: [
        frame("f", { columns: COLUMNS }),
        // 束は 3 枚入りで、1 行目のいちばん高いもの
        pile("p", { x: 999, z: 0, frame: "f" }),
        card("p1", { pile: "p" }),
        card("p2", { z: 1, pile: "p" }),
        card("p3", { z: 2, pile: "p" }),
        ...names.map((n, i) => card(n, { x: 999, z: i + 1, frame: "f" })),
      ],
    },
    emptyCatalog,
  );

  const pileHeight = CARD_HEIGHT + 2 * PILE_STEP;
  expect(canvas.frames).toEqual([
    {
      kind: "frame",
      id: "f",
      name: "枠 f",
      color: "gray",
      columns: COLUMNS,
      sort: "custom",
      position: { x: 0, y: 0 },
      size: {
        width: COLUMNS * CARD_WIDTH + (COLUMNS + 1) * FRAME_GAP,
        height: FRAME_HEADER + pileHeight + FRAME_GAP + CARD_HEIGHT + 2 * FRAME_GAP,
      },
      members: [id("p"), ...names.map(id)],
      // 束の中のカードも数える
      cardCount: 3 + COLUMNS,
    },
  ]);
  const at = new Map(canvas.items.map((i) => [i.id, i.position]));
  expect(at.get(id("p"))).toEqual(cell(0));
  expect(at.get(id("c4"))).toEqual(cell(5));
  // 最後の 1 つは、束の高さの行の次の行に送る
  expect(at.get(id("c5"))).toEqual(cell(0, pileHeight + FRAME_GAP));
});

test("中のものがない枠も、カード 1 枚分の大きさで描く", () => {
  const canvas = interpretCanvas({ objects: [frame("f")] }, emptyCatalog);

  expect(canvas.frames.map((f) => f.size)).toEqual([
    { width: CARD_WIDTH + 2 * FRAME_GAP, height: FRAME_HEADER + CARD_HEIGHT + 2 * FRAME_GAP },
  ]);
});

test("消えた枠を指すものは枠の外にあるとみなし、束の中のカードはカードの枠を見ず束の枠に従う", () => {
  const canvas = interpretCanvas(
    {
      objects: [
        frame("f"),
        card("lost", { x: 5, y: 6, frame: "gone" }),
        pile("p", { x: 300 }),
        // 束が枠の外にあるので、カードが枠を指していても枠に入らない
        card("a", { pile: "p", frame: "f" }),
        card("b", { z: 1, pile: "p", frame: "f" }),
      ],
    },
    emptyCatalog,
  );

  expect(canvas.frames.map((f) => f.members)).toEqual([[]]);
  expect(canvas.items.map((i) => [i.id, i.position])).toEqual([
    ["lost", { x: 5, y: 6 }],
    ["p", { x: 300, y: 0 }],
  ]);
});

test("横の枚数を決めない枠は、1 行に並べる", () => {
  const names = Array.from({ length: COLUMNS + 2 }, (_, i) => `c${i}`);
  const canvas = interpretCanvas(
    raw(frame("f", { columns: null }), ...names.map((n, i) => card(n, { z: i, frame: "f" }))),
    emptyCatalog,
  );

  expect(canvas.items.map((i) => i.position.y)).toEqual(names.map(() => cell(0).y));
});

test("名前順の枠は、束をいちばん下のカードの名前で並べる", () => {
  const before = raw(
    frame("f", { sort: "name" }),
    card("a", { z: 1, frame: "f" }),
    pile("p", { z: 2, frame: "f" }),
    card("p1", { pile: "p" }),
    card("p2", { z: 1, pile: "p" }),
  );
  const catalog = catalogOf({ "card-a": "Banana", "card-p1": "Apple", "card-p2": "Zebra" });

  expect(interpretCanvas(before, catalog).frames[0].members).toEqual([id("p"), id("a")]);
});

test("名前順の枠では、カタログにないカードを末尾に z の順で並べる", () => {
  const before = raw(
    frame("f", { sort: "name" }),
    card("lost1", { z: 1, frame: "f" }),
    card("b", { z: 2, frame: "f" }),
    card("lost2", { z: 3, frame: "f" }),
    card("a", { z: 4, frame: "f" }),
  );
  const catalog = catalogOf({ "card-a": "Apple", "card-b": "Banana" });

  expect(interpretCanvas(before, catalog).frames[0].members).toEqual(
    ["a", "b", "lost1", "lost2"].map(id),
  );
});

test("枠は、どのカードと束よりも下に描くので、items には入れない", () => {
  const canvas = interpretCanvas({ objects: [card("a"), frame("f", { z: 5 })] }, emptyCatalog);

  expect(canvas.items.map((i) => i.id)).toEqual(["a"]);
  expect(canvas.frames.map((f) => f.id)).toEqual(["f"]);
});

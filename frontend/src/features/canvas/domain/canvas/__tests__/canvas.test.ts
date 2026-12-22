import { expect, test } from "vitest";

import {
  card,
  frame,
  id,
  raw,
  catalogOf,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { CARD_HEIGHT, CARD_WIDTH, FRAME_GAP, FRAME_HEADER } from "@/features/canvas/domain/layout";

test("z の小さいものから描く。同じ z なら id の順にする", () => {
  const canvas = interpretCanvas(
    raw(card("b", { z: 1 }), card("c"), card("a", { z: 1 })),
    emptyCatalog,
  );

  expect(canvas.cards.map((c) => c.id)).toEqual(["c", "a", "b"]);
});

/** 枠が (0, 0) にあるときの、左から column 番目、1 行目から top だけ下の行のマスの位置。 */
const cell = (column: number, top = 0) => ({
  x: FRAME_GAP + column * (CARD_WIDTH + FRAME_GAP),
  y: FRAME_HEADER + FRAME_GAP + top,
});

const COLUMNS = 6;

test("枠の中のカードは、z の順に左から並べ、columns 個で次の行に送る。枚数は count を足し合わせる", () => {
  const names = Array.from({ length: COLUMNS }, (_, i) => `c${i}`);
  const canvas = interpretCanvas(
    raw(
      frame("f", { columns: COLUMNS }),
      card("many", { x: 999, count: 3, frame: "f" }),
      ...names.map((n, i) => card(n, { x: 999, z: i + 1, frame: "f" })),
    ),
    emptyCatalog,
  );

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
        height: FRAME_HEADER + 2 * CARD_HEIGHT + 3 * FRAME_GAP,
      },
      members: [id("many"), ...names.map(id)],
      cardCount: 3 + COLUMNS,
    },
  ]);
  const at = new Map(canvas.cards.map((c) => [c.id, c.position]));
  expect(at.get(id("many"))).toEqual(cell(0));
  expect(at.get(id("c4"))).toEqual(cell(5));
  expect(at.get(id("c5"))).toEqual(cell(0, CARD_HEIGHT + FRAME_GAP));
});

test("カードのない枠も、カード 1 枚分の大きさで描く", () => {
  const canvas = interpretCanvas({ objects: [frame("f")] }, emptyCatalog);

  expect(canvas.frames.map((f) => f.size)).toEqual([
    { width: CARD_WIDTH + 2 * FRAME_GAP, height: FRAME_HEADER + CARD_HEIGHT + 2 * FRAME_GAP },
  ]);
});

test("消えた枠を指すカードは枠の外にあるとみなし、自分の位置に描く", () => {
  const canvas = interpretCanvas(
    raw(frame("f"), card("lost", { x: 5, y: 6, frame: "gone" })),
    emptyCatalog,
  );

  expect(canvas.frames.map((f) => f.members)).toEqual([[]]);
  expect(canvas.cards.map((c) => [c.id, c.position])).toEqual([["lost", { x: 5, y: 6 }]]);
});

test("横の枚数を決めない枠は、1 行に並べる", () => {
  const names = Array.from({ length: COLUMNS + 2 }, (_, i) => `c${i}`);
  const canvas = interpretCanvas(
    raw(frame("f", { columns: null }), ...names.map((n, i) => card(n, { z: i, frame: "f" }))),
    emptyCatalog,
  );

  expect(canvas.cards.map((c) => c.position.y)).toEqual(names.map(() => cell(0).y));
});

test("自動で並べる枠では、カタログにないカードを末尾に z の順で並べる", () => {
  const before = raw(
    frame("f", { sort: "auto" }),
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

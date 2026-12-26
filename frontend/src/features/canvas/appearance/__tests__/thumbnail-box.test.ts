import { expect, test } from "vitest";

import { CardEditionId } from "@/domain/value-objects/card-edition-id";
import { CardId } from "@/domain/value-objects/card-id";
import { thumbnailBox } from "@/features/canvas/appearance/thumbnail-box";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, PlacedCard, Text } from "@/features/canvas/domain/canvas/canvas";

const card = (x: number, y: number): PlacedCard => ({
  kind: "card",
  id: CanvasObjectId(`card-${x}-${y}`),
  cardId: CardId("lu-bu"),
  editionId: CardEditionId("lu-bu-1"),
  count: 1,
  side: "front",
  position: { x, y },
});

const text = (settings: Partial<Text>): Text => ({
  kind: "text",
  id: CanvasObjectId("text"),
  position: { x: 0, y: 0 },
  text: "あ",
  width: null,
  fontSize: 100,
  ink: "black",
  ...settings,
});

const canvas = (part: Partial<Canvas>): Canvas => ({
  frames: [],
  cards: [],
  drawings: [],
  ...part,
});

test("何も置いていなければ null", () => {
  expect(thumbnailBox(canvas({}))).toBeNull();
});

test("離して置いたカードが、余白を空けてすべて入る", () => {
  expect(thumbnailBox(canvas({ cards: [card(-1000, 0), card(850, 790)] }))).toEqual({
    x: -1024,
    y: -24,
    width: 2048,
    height: 1048,
  });
});

test("カード 1 枚なら、カードを真ん中に置いて周りを広く空ける", () => {
  expect(thumbnailBox(canvas({ cards: [card(0, 0)] }))).toEqual({
    x: 75 - 320,
    y: 105 - 180,
    width: 640,
    height: 360,
  });
});

test("折り返すテキストは、折り返した行の分だけ高くみる", () => {
  const box = thumbnailBox(
    canvas({ drawings: [text({ text: "あいうえおかきくけこ", width: 200 })] }),
  );
  expect(box?.height).toBeCloseTo(5 * 137.5 + 48);
});

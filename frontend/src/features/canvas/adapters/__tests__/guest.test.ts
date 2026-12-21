import { afterEach, expect, test } from "vitest";

import { loadGuest } from "@/features/canvas/adapters/guest";

afterEach(() => localStorage.clear());

const japanese = (number: number) => `ゲスト ${number}`;
const english = (number: number) => `Guest ${number}`;

test("初めて開いたときに振った名前と色を、次に別の言語で開いたときも使う", () => {
  const first = loadGuest(japanese);

  expect(first.name).toMatch(/^ゲスト \d{4}$/);
  expect(loadGuest(english)).toEqual(first);
});

test("覚えている値が壊れていたら、振り直す", () => {
  localStorage.setItem("taleweaver.guest", "{");

  expect(loadGuest(japanese).name).toMatch(/^ゲスト \d{4}$/);
});

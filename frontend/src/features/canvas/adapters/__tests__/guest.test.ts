import { afterEach, expect, test } from "vitest";

import { loadGuest } from "@/features/canvas/adapters/guest";

afterEach(() => localStorage.clear());

test("初めて開いたときに振った名前と色を、次に開いたときも使う", () => {
  const first = loadGuest();

  expect(first.name).toMatch(/^ゲスト \d{4}$/);
  expect(loadGuest()).toEqual(first);
});

test("覚えている値が壊れていたら、振り直す", () => {
  localStorage.setItem("taleweaver.guest", "{");

  expect(loadGuest().name).toMatch(/^ゲスト \d{4}$/);
});

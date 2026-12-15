import { describe, expect, it } from "vitest";

import { normalizeText } from "../normalize-text.js";

describe("normalizeText", () => {
  it.each([
    ["曲がった引用符", "It can’t have ‘a’ “b”.", `It can't have 'a' "b".`],
    ["連続する空白と改行", "Draw  two cards. \n\nGlimpse 2.", "Draw two cards. Glimpse 2."],
    ["前後の空白と改行", " \nDraw a card.\n ", "Draw a card."],
    ["全角の英数字と空白", "ｄｒａｗ　２", "draw 2"],
    ["ノーブレークスペース", "champion.\u{a0}\nEphemerate", "champion. Ephemerate"],
    ["割り当てのない符号", "gets +2\u{fff0} POWER.", "gets +2 POWER."],
    ["空白だけ", " \n　", ""],
  ])("%sをそろえる", (_, text, expected) => {
    expect(normalizeText(text)).toBe(expected);
  });

  it("大文字と小文字、ダッシュ、記号は変えない", () => {
    const text = "Ephemerate — (4): Get +1POWER • REST, 100%_";

    expect(normalizeText(text)).toBe(text);
  });
});

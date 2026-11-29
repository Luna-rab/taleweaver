import { describe, expect, it } from "vitest";

import { BoardName } from "../board-name.js";
import { RuleViolation } from "../utils/rule-violation.js";

describe("BoardName", () => {
  it.each([
    ["1 文字", "a"],
    ["100 文字", "あ".repeat(100)],
    ["サロゲートペアを 100 文字", "𠮷".repeat(100)],
    ["中に空白を含む", "デッキ 案"],
  ])("%s の名前を受け付ける", (_, name) => {
    expect(BoardName(name)).toBe(name);
  });

  it.each([
    ["空", ""],
    ["101 文字", "あ".repeat(101)],
    ["前に空白がある", " デッキ"],
    ["後ろに改行がある", "デッキ\n"],
  ])("%s の名前を拒否する", (_, name) => {
    expect(() => BoardName(name)).toThrow(RuleViolation);
  });
});

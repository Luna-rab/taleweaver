import { describe, expect, it } from "vitest";

import { ByteSize } from "../byte-size.js";
import { CardCost } from "../card-cost.js";
import { ImageDimensions } from "../image-dimensions.js";
import { Legality } from "../legality.js";
import { Rarity } from "../rarity.js";
import { StatValue } from "../stat-value.js";
import { RuleViolation } from "../utils/rule-violation.js";

// 数を持つ value object の規則を、境界の値で確かめる。受け付ける値はそのまま返し、受け付けない値は
// RuleViolation を投げる（集約が rejected に変える）。

describe("StatValue", () => {
  it.each([0, 1, 32767])("smallint に入る 0 以上の整数 %d を受け付ける", (v) => {
    expect(StatValue(v)).toBe(v);
  });

  it.each([-1, 32768, 1.5, Number.NaN])("%d は拒否する", (v) => {
    expect(() => StatValue(v)).toThrow(RuleViolation);
  });
});

describe("ByteSize", () => {
  it("1 バイト以上を受け付ける", () => {
    expect(ByteSize(1)).toBe(1);
  });

  it.each([0, -1, 1.5])("空のファイルや整数でない大きさ %d は拒否する", (v) => {
    expect(() => ByteSize(v)).toThrow(RuleViolation);
  });
});

describe("ImageDimensions", () => {
  it("幅と高さがどちらも 1 以上の整数なら受け付ける", () => {
    expect(ImageDimensions({ width: 1, height: 1 })).toEqual({ width: 1, height: 1 });
  });

  it.each([
    { width: 0, height: 1 },
    { width: 1, height: 0 },
    { width: 1.5, height: 1 },
    { width: 1, height: -1 },
  ])("幅か高さが正の整数でなければ拒否する: %o", (v) => {
    expect(() => ImageDimensions(v)).toThrow(RuleViolation);
  });
});

describe("Rarity", () => {
  it.each([1, 9, 10])("1 以上の整数 %d を受け付ける。上限は置かない", (v) => {
    expect(Rarity(v)).toBe(v);
  });

  it.each([0, -1, 1.5])("%d は拒否する", (v) => {
    expect(() => Rarity(v)).toThrow(RuleViolation);
  });
});

describe("Legality", () => {
  it("どのフォーマットの上限も 0 以上の整数なら受け付ける。0 は禁止を表す", () => {
    expect(Legality({ STANDARD: 0, DRAFT: 3 })).toEqual({ STANDARD: 0, DRAFT: 3 });
    expect(Legality({})).toEqual({});
  });

  it.each<Record<string, number>>([{ STANDARD: 1, DRAFT: -1 }, { STANDARD: 1.5 }])(
    "上限が 0 以上の整数でないフォーマットが 1 つでもあれば拒否する: %o",
    (v) => {
      expect(() => Legality(v)).toThrow(RuleViolation);
    },
  );
});

describe("CardCost", () => {
  it.each([
    { type: "memory", value: 0 },
    { type: "reserve", value: 3 },
    { type: "reserve", value: "X" },
    { type: "aria", value: 1 },
    { type: "none" },
  ] as const)("0 以上の整数か X のコストと、コストなしを受け付ける: %o", (v) => {
    expect(CardCost(v)).toEqual(v);
  });

  it.each([
    { type: "memory", value: -1 },
    { type: "reserve", value: 1.5 },
  ] as const)("負の数や整数でないコストは拒否する: %o", (v) => {
    expect(() => CardCost(v)).toThrow(RuleViolation);
  });
});

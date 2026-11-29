import { describe, expect, it } from "vitest";

import { CardCharacteristics } from "../card-characteristics.js";
import { CardCost } from "../card-cost.js";
import { CardName } from "../card-name.js";
import { CardType } from "../card-type.js";
import { StatValue } from "../stat-value.js";
import { RuleViolation } from "../utils/rule-violation.js";

const one = StatValue(1);

/** どの種別の規則にも当たらない特性に、種別と上書きする値を足す。 */
function characteristics(types: string[], overrides: Partial<CardCharacteristics> = {}) {
  return {
    name: CardName("Some Card"),
    elements: [],
    classes: [],
    types: types.map((t) => CardType(t)),
    subtypes: [],
    cost: CardCost({ type: "memory", value: 1 }),
    level: null,
    life: null,
    power: null,
    durability: null,
    speed: null,
    effect: null,
    ...overrides,
  };
}

describe("CardCharacteristics", () => {
  it("種別ごとに総合ルールが求める特性を持っていれば受け付ける", () => {
    const cases = [
      characteristics(["CHAMPION"], { level: one, life: one }),
      characteristics(["ALLY"], { life: one, power: one }),
      characteristics(["WEAPON"], { power: one }),
      characteristics(["ATTACK"], { power: one }),
      characteristics(["REGALIA"]),
      characteristics(["ACTION"], { cost: CardCost({ type: "reserve", value: 2 }) }),
    ];
    cases.forEach((c) => expect(CardCharacteristics(c)).toEqual(c));
  });

  it.each([
    ["type が 1 つもない", characteristics([])],
    ["CHAMPION に level がない", characteristics(["CHAMPION"], { life: one })],
    ["CHAMPION に life がない", characteristics(["CHAMPION"], { level: one })],
    ["ALLY に life がない", characteristics(["ALLY"], { power: one })],
    ["ALLY に power がない", characteristics(["ALLY"], { life: one })],
    ["WEAPON に power がない", characteristics(["WEAPON"])],
    ["ATTACK に power がない", characteristics(["ATTACK"])],
    [
      "REGALIA のコストがリザーブ",
      characteristics(["REGALIA"], { cost: CardCost({ type: "reserve", value: 1 }) }),
    ],
    [
      "CHAMPION にコストがない",
      characteristics(["CHAMPION"], { level: one, life: one, cost: CardCost({ type: "none" }) }),
    ],
  ])("%s なら拒否する", (_, c) => {
    expect(() => CardCharacteristics(c)).toThrow(RuleViolation);
  });

  it("ルールが種別を限っていない特性は、どの種別が持っていても受け付ける", () => {
    const action = characteristics(["ACTION"], { level: one, life: one, durability: one });
    expect(CardCharacteristics(action)).toEqual(action);
  });
});

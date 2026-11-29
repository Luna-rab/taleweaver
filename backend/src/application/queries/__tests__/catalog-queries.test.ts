import { describe, expect, it } from "vitest";

import { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { displayEdition } from "../catalog-queries.js";

const WITHDRAWN_AT = new Date("2026-11-28T00:00:00Z");

function edition(id: string, o: { isDefault?: boolean; withdrawnAt?: Date } = {}) {
  return {
    id: CardEditionId(`0190f000-0000-7000-8000-00000000000${id}`),
    isDefault: o.isDefault ?? false,
    withdrawnAt: o.withdrawnAt ?? null,
  };
}

describe("displayEdition", () => {
  it("既定のエディションがあれば、それを選ぶ", () => {
    const chosen = edition("3", { isDefault: true });
    expect(displayEdition([edition("1"), chosen, edition("2")])).toBe(chosen);
  });

  it("既定がなければ、渡した順によらず、取り下げていないもののうち id の最も小さいものを選ぶ", () => {
    const smallest = edition("2");
    expect(
      displayEdition([edition("3"), smallest, edition("1", { withdrawnAt: WITHDRAWN_AT })]),
    ).toBe(smallest);
  });

  it("すべて取り下げていれば、id の最も小さいものを選ぶ", () => {
    const smallest = edition("1", { withdrawnAt: WITHDRAWN_AT });
    expect(displayEdition([edition("2", { withdrawnAt: WITHDRAWN_AT }), smallest])).toBe(smallest);
  });

  it("エディションがなければ undefined を返す", () => {
    expect(displayEdition([])).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";

import { CalendarDate } from "../calendar-date.js";
import { CardFaceSlug } from "../card-face-slug.js";
import { CardReference, referenceKey, sameReference } from "../card-reference.js";
import { ReferenceKind } from "../reference-kind.js";
import { RulingDescription } from "../ruling-description.js";
import { RulingTitle } from "../ruling-title.js";
import { Ruling, isErrata, sameRuling } from "../ruling.js";

function ruling(title: string | null, addedOn = "2026-01-02", description = "A ruling.") {
  return Ruling({
    title: title === null ? null : RulingTitle(title),
    addedOn: CalendarDate(addedOn),
    description: RulingDescription(description),
  });
}

describe("sameRuling", () => {
  it("題・日付・文の 3 つがすべて同じときだけ同じ裁定とみなす", () => {
    expect(sameRuling(ruling("ERRATA"), ruling("ERRATA"))).toBe(true);
    expect(sameRuling(ruling(null), ruling(null))).toBe(true);
    expect(sameRuling(ruling("ERRATA"), ruling(null))).toBe(false);
    expect(sameRuling(ruling(null), ruling(null, "2026-01-03"))).toBe(false);
    expect(sameRuling(ruling(null), ruling(null, "2026-01-02", "Fixed typo."))).toBe(false);
  });
});

describe("isErrata", () => {
  it.each(["ERRATA", "ERRATA, DTR", "errata"])("題に ERRATA を含む %j はエラッタ", (title) => {
    expect(isErrata(ruling(title))).toBe(true);
  });

  it.each(["CLARIFICATION", null])("題が %j ならエラッタではない", (title) => {
    expect(isErrata(ruling(title))).toBe(false);
  });
});

function ref(kind: string, slug: string) {
  return CardReference({ kind: ReferenceKind(kind), targetSlug: CardFaceSlug(slug) });
}

describe("CardReference", () => {
  it("種類と参照先の slug が同じときだけ同じ参照とみなし、同じ鍵にする", () => {
    expect(sameReference(ref("GENERATE", "a"), ref("GENERATE", "a"))).toBe(true);
    expect(sameReference(ref("GENERATE", "a"), ref("REFERENCE", "a"))).toBe(false);
    expect(sameReference(ref("GENERATE", "a"), ref("GENERATE", "b"))).toBe(false);
    expect(referenceKey(ref("GENERATE", "a"))).toBe(referenceKey(ref("GENERATE", "a")));
  });

  it("区切りをまたいで文字をずらしても、別の鍵にする", () => {
    expect(referenceKey(ref("A-B", "C"))).not.toBe(referenceKey(ref("A", "B-C")));
  });
});

import { describe, expect, it } from "vitest";

import { CalendarDate } from "../calendar-date.js";
import { CardClass } from "../card-class.js";
import { CardEditionFaceSlug } from "../card-edition-face-slug.js";
import { CardEditionFaceSourceId } from "../card-edition-face-source-id.js";
import { CardFaceSlug } from "../card-face-slug.js";
import { CardFaceSourceId } from "../card-face-source-id.js";
import { CardSetSourceId } from "../card-set-source-id.js";
import { CardType } from "../card-type.js";
import { Element } from "../element.js";
import { ImageContentType } from "../image-content-type.js";
import { ImageSourcePath } from "../image-source-path.js";
import { RulingTitle } from "../ruling-title.js";
import { RuleViolation } from "../utils/rule-violation.js";

// 文字列を持つ value object の規則を、境界の値で確かめる。受け付ける値はそのまま返し、受け付けない値は
// RuleViolation を投げる（集約が rejected に変える）。

describe.each([
  ["CardFaceSourceId", CardFaceSourceId],
  ["CardEditionFaceSourceId", CardEditionFaceSourceId],
  ["CardSetSourceId", CardSetSourceId],
] as const)("%s", (_, SourceId) => {
  it("大文字小文字を区別したまま受け付ける", () => {
    expect(SourceId("Wa5g8PP0Q1")).toBe("Wa5g8PP0Q1");
  });

  it.each(["", " abc", "abc "])("空か、前後に空白がある %j は拒否する", (v) => {
    expect(() => SourceId(v)).toThrow(RuleViolation);
  });
});

describe.each([
  ["CardFaceSlug", CardFaceSlug],
  ["CardEditionFaceSlug", CardEditionFaceSlug],
] as const)("%s", (_, Slug) => {
  it("空白のない文字列を受け付ける", () => {
    expect(Slug("lorraine-blademaster")).toBe("lorraine-blademaster");
  });

  it.each(["", "two words", "trailing "])("空か、空白を含む %j は拒否する", (v) => {
    expect(() => Slug(v)).toThrow(RuleViolation);
  });
});

describe("RulingTitle", () => {
  it("中身のある題を受け付ける", () => {
    expect(RulingTitle("ERRATA, DTR")).toBe("ERRATA, DTR");
  });

  it.each(["", "   "])("空白だけの題 %j は拒否する。題がないときは null で表す", (v) => {
    expect(() => RulingTitle(v)).toThrow(RuleViolation);
  });
});

describe("ImageSourcePath", () => {
  it("/ で始まり空白のないパスを受け付ける", () => {
    expect(ImageSourcePath("/cards/images/a.jpg")).toBe("/cards/images/a.jpg");
  });

  it.each(["", "/", "cards/images/a.jpg", "/cards/images/a b.jpg"])("%j は拒否する", (v) => {
    expect(() => ImageSourcePath(v)).toThrow(RuleViolation);
  });
});

describe("ImageContentType", () => {
  it.each(["image/jpeg", "image/webp"])("image/ で始まる %s を受け付ける", (v) => {
    expect(ImageContentType(v)).toBe(v);
  });

  it.each(["image/", "text/html", "image/ jpeg", "text/image/png", "image/png extra"])(
    "%j は拒否する",
    (v) => {
      expect(() => ImageContentType(v)).toThrow(RuleViolation);
    },
  );
});

describe("CalendarDate", () => {
  it.each(["2024-02-29", "2026-12-31"])("実在する YYYY-MM-DD の日付 %s を受け付ける", (v) => {
    expect(CalendarDate(v)).toBe(v);
  });

  it.each(["2023-02-29", "2026-13-01", "2026-1-02", "2026-01-02T00:00:00", "x2026-01-02"])(
    "実在しない日付や、YYYY-MM-DD でない %j は拒否する",
    (v) => {
      expect(() => CalendarDate(v)).toThrow(RuleViolation);
    },
  );
});

describe("総合ルールの一覧から選ぶ値", () => {
  it("一覧にある値は受け付け、ない値は拒否する", () => {
    expect(CardClass("MAGE")).toBe("MAGE");
    expect(Element("FIRE")).toBe("FIRE");
    expect(CardType("CHAMPION")).toBe("CHAMPION");
    expect(() => CardClass("mage")).toThrow(RuleViolation);
    expect(() => Element("SHADOW")).toThrow(RuleViolation);
    expect(() => CardType("SPELL")).toThrow(RuleViolation);
  });

  it.each(["TOKEN", "UNLOCKABLE"])(
    "一覧になくても、カードの typeline に書かれる %s は type として受け付ける",
    (v) => {
      expect(CardType(v)).toBe(v);
    },
  );
});

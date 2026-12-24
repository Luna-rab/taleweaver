import { Hono } from "hono";
import { z } from "zod";

import type { CatalogQueries, NumberRange } from "../../../application/queries/catalog-queries.js";
import { CardClass } from "../../../domain/value-objects/card-class.js";
import { PAID_COST_TYPES } from "../../../domain/value-objects/card-cost.js";
import { CardId } from "../../../domain/value-objects/card-id.js";
import { CardSetPrefix } from "../../../domain/value-objects/card-set-prefix.js";
import { CardSpeed } from "../../../domain/value-objects/card-speed.js";
import { CardType } from "../../../domain/value-objects/card-type.js";
import { Element } from "../../../domain/value-objects/element.js";
import { Rarity } from "../../../domain/value-objects/rarity.js";
import { Subtype } from "../../../domain/value-objects/subtype.js";
import { normalizeText } from "../../../domain/value-objects/utils/normalize-text.js";
import { RuleViolation } from "../../../domain/value-objects/utils/rule-violation.js";
import { pageQuery, validate } from "../validation.js";

const cardIdParam = z.object({ id: z.uuid().transform(CardId) });

// 一覧を絞る条件の書き方は docs/catalog-search.md にある。どの条件も、空の値は付けなかったものとして扱う。

/** value object の規則に合わない値を、500 ではなく 400 にする。zod は transform の中の例外を失敗に変えない。 */
const valueObject = <T>(make: (v: string) => T) =>
  z.string().transform((v, ctx): T => {
    try {
      return make(v);
    } catch (e) {
      /* v8 ignore next -- @preserve value object が投げるのは RuleViolation だけ */
      if (!(e instanceof RuleViolation)) throw e;
      ctx.addIssue({ code: "custom", message: e.message });
      return z.NEVER;
    }
  });

const splitByComma = (v: string) =>
  v
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

const unlessEmpty = <T>(items: readonly T[]) => (items.length === 0 ? undefined : items);

/** カンマ区切りで、どれかに当たればよい値を並べる。 */
const anyOf = <T>(item: z.ZodType<T, string>) =>
  z.string().transform(splitByComma).pipe(z.array(item)).transform(unlessEmpty).optional();

/** anyOf に加えて、キーを繰り返すとそのすべてに当たるものに絞る。 */
const allOfAny = <T>(item: z.ZodType<T, string>) =>
  z
    .union([z.string(), z.array(z.string())])
    .transform((v) =>
      [v]
        .flat()
        .map(splitByComma)
        .filter((group) => group.length > 0),
    )
    .pipe(z.array(z.array(item)))
    .transform(unlessEmpty)
    .optional();

// 上限は、比べる量を抑えるため。カードの名前は長くても 30 文字。
const phrase = z
  .string()
  .overwrite(normalizeText)
  .max(100)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

// 桁を限るのは、比べる DB の列が smallint で、入らない数を渡すと問い合わせが失敗するため。
const EXACT = /^\d{1,4}$/;
const RANGE = /^(\d{0,4})\.\.(\d{0,4})$/;

function toRange(v: string, ctx: z.RefinementCtx): NumberRange | undefined {
  if (v === "") return undefined;
  if (EXACT.test(v)) return { min: Number(v), max: Number(v) };
  const [, min, max] = RANGE.exec(v) ?? [];
  if (!min && !max) {
    ctx.addIssue({ code: "custom", message: "3・3..・..5・3..5 のどれかの形で書く（4 桁まで）" });
    return z.NEVER;
  }
  return { min: min ? Number(min) : null, max: max ? Number(max) : null };
}

const range = z.string().trim().transform(toRange).optional();

const upperCased = <T>(make: (v: string) => T) => valueObject((v) => make(v.toUpperCase()));

const cardListQuery = pageQuery.extend({
  sort: z.enum(["nameAsc", "nameDesc", "costAsc", "costDesc"]).optional(),
  name: phrase,
  text: phrase,
  element: allOfAny(upperCased(Element)),
  class: allOfAny(upperCased(CardClass)),
  type: allOfAny(upperCased(CardType)),
  subtype: allOfAny(upperCased(Subtype)),
  costType: anyOf(z.enum([...PAID_COST_TYPES, "none"])),
  cost: z
    .string()
    .trim()
    .transform((v, ctx) => (v.toUpperCase() === "X" ? ("X" as const) : toRange(v, ctx)))
    .optional(),
  level: range,
  life: range,
  power: range,
  durability: range,
  speed: anyOf(z.enum(["fast", "slow"]).transform(CardSpeed)),
  set: anyOf(z.string().transform(CardSetPrefix)),
  rarity: anyOf(
    z
      .string()
      .regex(EXACT)
      .pipe(valueObject((v) => Rarity(Number(v)))),
  ),
  illustrator: phrase,
});

export function cardRoutes(
  catalog: Pick<CatalogQueries, "listCards" | "listCardFilterOptions" | "findCard">,
) {
  return (
    new Hono()
      .get("/", validate("query", cardListQuery), async (c) => {
        return c.json(await catalog.listCards(c.req.valid("query")), 200);
      })
      // /:id より先に置く。後に置くと、filter-options が id として読まれて 400 になる。
      .get("/filter-options", async (c) => {
        return c.json(await catalog.listCardFilterOptions(), 200);
      })
      .get("/:id", validate("param", cardIdParam), async (c) => {
        const card = await catalog.findCard(c.req.valid("param").id);
        return card === null ? c.json({ error: "カードがない" }, 404) : c.json(card, 200);
      })
  );
}

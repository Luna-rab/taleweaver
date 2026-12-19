import { afterEach, expect, test, vi } from "vitest";

import { fetchCards } from "@/infrastructure/http/catalog";

/** backend の代わりに空のページを返し、送られた URL を記録する。 */
function stubBackend() {
  const fetch = vi.fn(async (_input: Request) =>
    Response.json({ items: [], total: 0, limit: 24, offset: 0 }),
  );
  vi.stubGlobal("fetch", fetch);
  return () => new URL(fetch.mock.calls[0]![0].url).searchParams;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("ページと条件を問い合わせに載せる", async () => {
  const sent = stubBackend();

  await fetchCards({ limit: 24, offset: 48, filter: { name: "nameless champ" } });

  expect(Object.fromEntries(sent())).toEqual({
    limit: "24",
    offset: "48",
    name: "nameless champ",
  });
});

test("filter を渡すと、繰り返すキーも含めて問い合わせに載せる", async () => {
  const sent = stubBackend();

  await fetchCards({
    limit: 24,
    offset: 0,
    filter: { type: ["ALLY", "GREATER BOON"], element: "FIRE,WATER", cost: "..3" },
  });

  expect(sent().getAll("type")).toEqual(["ALLY", "GREATER BOON"]);
  expect(sent().get("element")).toBe("FIRE,WATER");
  expect(sent().get("cost")).toBe("..3");
});

test("filter を渡さなければ、ページだけを問い合わせる", async () => {
  const sent = stubBackend();

  await fetchCards({ limit: 24, offset: 0 });

  expect(Object.fromEntries(sent())).toEqual({ limit: "24", offset: "0" });
});

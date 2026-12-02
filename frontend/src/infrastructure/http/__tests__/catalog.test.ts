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

test("name を渡すと、問い合わせに載せる", async () => {
  const sent = stubBackend();

  await fetchCards({ limit: 24, offset: 48, name: "nameless champ" });

  expect(Object.fromEntries(sent())).toEqual({
    limit: "24",
    offset: "48",
    name: "nameless champ",
  });
});

test("name を渡さなければ、問い合わせに載せない", async () => {
  const sent = stubBackend();

  await fetchCards({ limit: 24, offset: 0 });

  expect(sent().has("name")).toBe(false);
});

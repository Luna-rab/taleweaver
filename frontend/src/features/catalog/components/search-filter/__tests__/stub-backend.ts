import { fireEvent, screen, within } from "@testing-library/react";
import { vi } from "vitest";

// search-filter/ の部品のテストが共有する、backend の代わりと、filter-screen.tsx の画面を操る関数。

/**
 * backend の代わりに、カードの一覧は 30 枚のうち問い合わせのページの分を返し、選択肢とセットも返す。
 * カードの一覧に送られた問い合わせを記録する。キーを繰り返した値は配列にする。
 */
export function stubBackend() {
  const fetch = vi.fn(async (input: Request) => {
    const url = new URL(input.url);
    if (url.pathname.endsWith("/filter-options")) {
      return Response.json({ subtypes: ["DRAGON"], illustrators: ["Hanh Chu"], rarities: [1, 2] });
    }
    if (url.pathname.endsWith("/sets")) {
      // backend は発売の古い順に返す
      return Response.json([
        { id: "d", prefix: "DOA", name: "Dawn", language: "EN", releaseDate: "2023-01-01" },
        { id: "c", prefix: "CBL", name: "Cobalt", language: "EN", releaseDate: "2026-12-11" },
        { id: "u", prefix: "SP4", name: "Supporter", language: "EN", releaseDate: null },
      ]);
    }
    const offset = Number(url.searchParams.get("offset"));
    const items = Array.from({ length: 10 }, (_, i) => ({
      id: `card-${offset + i}`,
      front: { characteristics: { name: `Card ${offset + i}` } },
    }));
    return Response.json({ items, total: 30, limit: 10, offset });
  });
  vi.stubGlobal("fetch", fetch);
  return () =>
    fetch.mock.calls
      .map(([req]) => new URL(req.url))
      .filter((url) => url.pathname.endsWith("/cards"))
      .map(({ searchParams }) =>
        Object.fromEntries(
          [...new Set(searchParams.keys())].map((key) => {
            const values = searchParams.getAll(key);
            return [key, values.length === 1 ? values[0] : values];
          }),
        ),
      );
}

/** 名前が group の欄で、name の値を押す。 */
export const toggle = (group: string, name: string) =>
  fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name }));

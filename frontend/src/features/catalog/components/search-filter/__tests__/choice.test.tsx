import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import {
  stubBackend,
  toggle,
} from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("値を選ぶと、待たずにどれかを持つ条件を付けて 1 ページ目から読み直す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  await screen.findByText("Card 0");
  fireEvent.click(await screen.findByRole("button", { name: "次へ" }));
  await screen.findByText("11〜20");

  toggle("属性", "Fire");
  toggle("属性", "Water");

  await waitFor(() =>
    expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", element: "FIRE,WATER" }),
  );
});

test("AND にすると、選んだ値ごとにキーを繰り返す。値を選ぶ前にも切り替えられる", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);

  fireEvent.click(screen.getByRole("button", { name: "AND" }));
  toggle("タイプ", "Ally");
  toggle("タイプ", "Greater Boon");

  await waitFor(() =>
    expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", type: ["ALLY", "GREATER BOON"] }),
  );
  expect(screen.getByRole("group", { name: "タイプの当て方" })).toBeInTheDocument();
});

test("押している方をもう一度押しても、切り替わらない", () => {
  stubBackend();
  render(<FilterScreen />);

  fireEvent.click(screen.getByRole("button", { name: "OR" }));

  expect(screen.getByRole("button", { name: "OR" })).toHaveAttribute("aria-pressed", "true");
});

test("レアリティは略号で並べ、選んだ値を、押した順ではなく並べた順に数で探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  await screen.findByRole("group", { name: "レアリティ" });

  toggle("レアリティ", "U");
  toggle("レアリティ", "C");

  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", rarity: "1,2" }));
});

test("速さは、選んだどれかで探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);

  toggle("速さ", "Fast");

  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", speed: "fast" }));
});

test("サブタイプとセットは、読んだ選択肢を候補にし、セットは名前も添える", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  await screen.findByRole("group", { name: "サブタイプ" });

  toggle("サブタイプ", "Dragon");
  toggle("セット", "CBL — Cobalt");

  await waitFor(() =>
    expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", subtype: "DRAGON", set: "CBL" }),
  );
});

test("セットは発売の新しい順に並べ、発売日のないセットは最後に置く", async () => {
  stubBackend();
  render(<FilterScreen />);
  const sets = await screen.findByRole("group", { name: "セット" });

  expect(
    within(sets)
      .getAllByRole("button")
      .map((b) => b.textContent),
  ).toEqual(["CBL — Cobalt", "DOA — Dawn", "SP4 — Supporter"]);
});

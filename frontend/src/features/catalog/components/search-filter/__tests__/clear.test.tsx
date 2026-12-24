import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import {
  stubBackend,
  toggle,
} from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("付けている条件の数を、名前も 1 つと数えて出す", async () => {
  stubBackend();
  render(<FilterScreen />);
  expect(screen.queryByLabelText("条件の数")).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "champ" } });
  toggle("Speed", "Fast");

  expect(screen.getByLabelText("条件の数")).toHaveTextContent("2");
});

test("すべて解除で名前も含めて条件をすべて外し、条件がなければ押せない", async () => {
  stubBackend();
  render(<FilterScreen />);
  const clear = screen.getByRole("button", { name: "すべて解除" });
  expect(clear).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "champ" } });
  toggle("Speed", "Fast");

  fireEvent.click(clear);

  expect(clear).toBeDisabled();
  expect(screen.getByLabelText("Name")).toHaveValue("");
  expect(screen.queryByText("Speed: Fast")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("条件の数")).not.toBeInTheDocument();
});

test("すべて解除では、打つ欄も待たずに外し、打つ欄だけの条件で読み直さない", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  fireEvent.change(screen.getByLabelText("Rules text"), { target: { value: "draw" } });
  toggle("Speed", "Fast");
  await waitFor(() =>
    expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", text: "draw", speed: "fast" }),
  );

  fireEvent.click(screen.getByRole("button", { name: "すべて解除" }));
  // 条件のない 1 ページ目は最初に読んだキャッシュを使うので、問い合わせは増えない。打つ欄を待つ時間より長く待って確かめる
  await new Promise((resolve) => setTimeout(resolve, 500));

  expect(sent().filter((q) => q.text !== undefined && q.speed === undefined)).toEqual([]);
});

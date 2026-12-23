import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import { stubBackend } from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("名前は、打ち終えてから前後の空白を除いて 1 回だけ読み直す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  const name = screen.getByLabelText("Name");

  fireEvent.change(name, { target: { value: " ch" } });
  fireEvent.change(name, { target: { value: "  champ " } });

  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", name: "champ" }));
  expect(sent().filter((q) => q.name !== undefined)).toHaveLength(1);
});

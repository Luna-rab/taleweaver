import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import { stubBackend } from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("効果文は、打ち終えてから 1 回だけ読み直す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  const text = screen.getByLabelText("Rules text");

  fireEvent.change(text, { target: { value: "dr" } });
  fireEvent.change(text, { target: { value: "draw" } });

  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", text: "draw" }));
  expect(sent().filter((q) => q.text !== undefined)).toHaveLength(1);
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import { stubBackend } from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("イラストレーターは、読んだ名前を候補に渡し、打った値で探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  const illustrator = await screen.findByLabelText("イラストレーター");

  fireEvent.change(illustrator, { target: { value: "Hanh" } });

  expect(illustrator).toHaveAttribute("data-items", "Hanh Chu");
  await waitFor(() =>
    expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", illustrator: "Hanh" }),
  );
});

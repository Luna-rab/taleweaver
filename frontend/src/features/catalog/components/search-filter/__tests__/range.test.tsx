import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import { stubBackend } from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("範囲の欄には、数字だけを 4 桁まで打てる", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  const min = screen.getByLabelText("Cost の下限");

  fireEvent.change(min, { target: { value: "1a23456" } });

  expect(min).toHaveValue("1234");
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "1234.." }));
});

test("全角の数字は、半角にして残す", () => {
  stubBackend();
  render(<FilterScreen />);
  const min = screen.getByLabelText("Cost の下限");

  fireEvent.change(min, { target: { value: "３" } });

  expect(min).toHaveValue("3");
});

test("コストを X に絞ると、範囲の欄を押せなくし、X で探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);

  fireEvent.click(screen.getByRole("button", { name: "X" }));

  expect(screen.getByLabelText("Cost の下限")).toBeDisabled();
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "X" }));
});

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { FilterScreen } from "@/features/catalog/components/search-filter/__tests__/filter-screen";
import { stubBackend } from "@/features/catalog/components/search-filter/__tests__/stub-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

const move = (name: string, value: number) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });

const costText = () => within(screen.getByRole("group", { name: "Cost" })).getByRole("status");

test("端にあるつまみの側は、限りなしで探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);

  move("Cost の下限", 3);
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "3.." }));

  move("Cost の上限", 5);
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "3..5" }));

  move("Cost の下限", 0);
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "..5" }));
});

test("両方のつまみを端に戻すと、条件を外す", () => {
  stubBackend();
  render(<FilterScreen />);

  move("Cost の下限", 3);
  expect(costText()).toHaveTextContent("3〜");
  expect(screen.getByLabelText("条件の数")).toHaveTextContent("1");

  move("Cost の下限", 0);
  expect(costText()).toHaveTextContent("指定なし");
  expect(screen.queryByRole("button", { name: "Cost の条件を外す" })).not.toBeInTheDocument();
});

test("コストを X に絞ると、範囲のつまみを動かせなくし、X で探す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  move("Cost の下限", 3);

  fireEvent.click(screen.getByRole("button", { name: "X" }));

  expect(screen.getByLabelText("Cost の下限")).toBeDisabled();
  expect(costText()).toHaveTextContent("X Cost");
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", cost: "X" }));

  fireEvent.click(screen.getByRole("button", { name: "X" }));
  expect(costText()).toHaveTextContent("3〜");
});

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

test("付けた条件をチップで出し、× でその条件だけを外す", async () => {
  const sent = stubBackend();
  render(<FilterScreen />);
  fireEvent.change(screen.getByLabelText("名前"), { target: { value: "champ" } });
  toggle("属性", "Fire");
  await screen.findByText("属性: Fire");
  expect(screen.getByText("名前: champ")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "属性の条件を外す" }));

  expect(screen.queryByText("属性: Fire")).not.toBeInTheDocument();
  expect(screen.getByText("名前: champ")).toBeInTheDocument();
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", name: "champ" }));
});

test("セットのチップは略号だけを出す", async () => {
  stubBackend();
  render(<FilterScreen />);
  await screen.findByRole("group", { name: "セット" });

  toggle("セット", "CBL — Cobalt");

  expect(screen.getByText("セット: CBL")).toBeInTheDocument();
});

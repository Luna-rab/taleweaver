import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, test, vi } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { routes } from "@/app/router";
import { fetchBoards } from "@/infrastructure/http/boards";

vi.mock("@/infrastructure/http/boards");

test("/ を開くと、/boards に移ってボードの一覧を出す", async () => {
  vi.mocked(fetchBoards).mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });

  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  const main = within(screen.getByRole("main"));
  expect(await main.findByText("まだボードがありません")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/boards");
  expect(screen.getByRole("banner")).toBeInTheDocument();
});

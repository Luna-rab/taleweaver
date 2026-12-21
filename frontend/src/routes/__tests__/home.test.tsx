import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, test } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { routes } from "@/app/router";

test("/ を開くと、ヘッダーの下に見出しとボタンが表示される", () => {
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });

  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  expect(screen.getByRole("banner")).toBeInTheDocument();

  const main = within(screen.getByRole("main"));
  expect(main.getByRole("heading", { name: "Taleweaver" })).toBeInTheDocument();
  expect(main.getByRole("button", { name: "はじめる" })).toBeInTheDocument();
});

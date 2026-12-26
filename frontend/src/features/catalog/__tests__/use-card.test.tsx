import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { CardId } from "@/domain/value-objects/card-id";
import {
  loadCardsForDecoration,
  useRetryCards,
  useRetryCatalog,
} from "@/features/catalog/use-card";
import { fetchCard } from "@/infrastructure/http/catalog";

vi.mock("@/infrastructure/http/catalog");

const shown = ["catalog", "card", "shown"];
const failed = ["catalog", "card", "failed"];

const failToRead = () => Promise.reject(new Error("通信の失敗"));

test.each([
  ["useRetryCards", useRetryCards],
  ["useRetryCatalog", useRetryCatalog],
])(
  "%s は、1 度も読めなかったものだけを忘れ、読み直しに失敗したカードは残す",
  async (_, useRetry) => {
    const client = createQueryClient();
    client.setQueryData(shown, { name: "見えているカード" });
    await client.prefetchQuery({ queryKey: shown, queryFn: failToRead });
    await client.prefetchQuery({ queryKey: failed, queryFn: failToRead });
    expect([shown, failed].map((key) => client.getQueryState(key)?.status)).toEqual([
      "error",
      "error",
    ]);

    const { result: retry } = renderHook(() => useRetry(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    retry.current();

    expect(client.getQueryData(shown)).toEqual({ name: "見えているカード" });
    expect(client.getQueryState(failed)).toBeUndefined();
  },
);

test("loadCardsForDecoration は、後から失敗したカードも含めて、失敗をキャッシュに残さない", async () => {
  vi.mocked(fetchCard).mockImplementation(async (id) => {
    if (id === "later") await new Promise((resolve) => setTimeout(resolve, 20));
    return failToRead();
  });
  const client = createQueryClient();

  await expect(loadCardsForDecoration(client, [CardId("first"), CardId("later")])).rejects.toThrow(
    "通信の失敗",
  );
  expect(client.getQueryCache().getAll()).toHaveLength(1);

  await vi.waitFor(() => expect(client.getQueryCache().getAll()).toEqual([]));
});

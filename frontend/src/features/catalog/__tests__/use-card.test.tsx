import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { useRetryCards, useRetryCatalog } from "@/features/catalog/use-card";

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

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { useDebouncedValue } from "@/lib/use-debounced-value";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const toEmpty = (_prev: string, next: string) => next === "";

test("値が ms の間変わらなかったら、その値を返す", () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
    initialProps: { value: "a" },
  });

  rerender({ value: "ab" });
  expect(result.current).toBe("a");

  act(() => vi.advanceTimersByTime(300));
  expect(result.current).toBe("ab");
});

test("skipWait が true を返す変わり方では待たず、待っていた前の値も捨てる", () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300, toEmpty), {
    initialProps: { value: "abc" },
  });

  rerender({ value: "" });
  expect(result.current).toBe("");

  // 空にしてすぐ打ち直しても、消した値には戻らない
  rerender({ value: "x" });
  expect(result.current).toBe("");

  act(() => vi.advanceTimersByTime(300));
  expect(result.current).toBe("x");
});

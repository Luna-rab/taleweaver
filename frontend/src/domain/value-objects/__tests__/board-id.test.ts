import { expect, test } from "vitest";

import { parseBoardId } from "@/domain/value-objects/board-id";

test("parseBoardId は、UUID の形の文字列をボードの id にする", () => {
  expect(parseBoardId("019a4000-0000-7000-8000-000000000001")).toBe(
    "019a4000-0000-7000-8000-000000000001",
  );
});

test("parseBoardId は、UUID の形でなければ null を返す", () => {
  expect(parseBoardId("not-a-uuid")).toBeNull();
});

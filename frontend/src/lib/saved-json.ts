import type { z } from "zod";

import { parseJson } from "@/lib/parse-json";

/** このブラウザの localStorage に覚えた値。覚えていないか、壊れていれば（手で書き換えられたなど）null。 */
export function loadSaved<T>(key: string, schema: z.ZodType<T>): T | null {
  const saved = schema.safeParse(parseJson(localStorage.getItem(key) ?? ""));
  return saved.success ? saved.data : null;
}

export const save = (key: string, value: unknown) =>
  localStorage.setItem(key, JSON.stringify(value));

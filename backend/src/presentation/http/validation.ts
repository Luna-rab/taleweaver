import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

// 複数のルートで使う検証だけを置く。1 つのルートだけが使う schema は、そのルートのファイルに置く。

/** zValidator の既定の失敗の応答は zod の結果をそのまま返すので、ほかのエラーと同じ { error } の 400 にそろえる。 */
export const validate = <T extends "param" | "query" | "json", S extends z.ZodType>(
  target: T,
  schema: S,
) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) return c.json({ error: z.prettifyError(result.error) }, 400);
  });

// クエリの値は文字列で届く。<string> を付けて、RPC のクライアントにも文字列で渡させる。
export const pageQuery = z.object({
  limit: z.coerce.number<string>().int().min(1).max(100).default(50),
  offset: z.coerce.number<string>().int().min(0).default(0),
});

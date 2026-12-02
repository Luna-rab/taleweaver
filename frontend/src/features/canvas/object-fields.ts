import { z } from "zod";

import { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObject } from "@/features/canvas/domain/model";

/** オブジェクトの id 以外の欄。 */
export type ObjectFields = Omit<CanvasObject, "id">;

/**
 * オブジェクトの id 以外の欄の形。Yjs のドキュメントとクリップボードから読んだ値を、これで確かめる。
 * どちらも他人や別のタブが書いた値なので、TypeScript の型を信じずに確かめる。
 */
const objectFields = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("card"),
    position: z.object({ x: z.number(), y: z.number() }),
    cardId: z.string().transform(CardId),
  }),
]) satisfies z.ZodType<ObjectFields>;

/** 書くときの形（cardId はただの string）。 */
export type ObjectFieldsInput = z.input<typeof objectFields>;

/**
 * 読んだ値を確かめ、形が合えば 1 つ、合わなければ空の配列で返す。flatMap で、合わないものを読み飛ばすのに使う。
 * 知らない kind も形が合わないものとして読み飛ばす。新しい版のクライアントが足した種類で、全体を読めなくしないため。
 */
export function parseObjectFields(value: unknown): ObjectFields[] {
  const parsed = objectFields.safeParse(value);
  return parsed.success ? [parsed.data] : [];
}

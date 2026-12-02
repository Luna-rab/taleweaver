import { z } from "zod";

import { CardId } from "@/domain/value-objects/card-id";

/**
 * オブジェクトの id 以外の欄の形。Yjs のドキュメントとクリップボードから読んだ値を、これで確かめる。
 * どちらも他人や別のタブが書いた値なので、TypeScript の型を信じずに確かめる。
 */
export const objectFields = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("card"),
    position: z.object({ x: z.number(), y: z.number() }),
    cardId: z.string().transform(CardId),
  }),
]);

/** 書くときの形（cardId はただの string）。 */
export type ObjectFieldsInput = z.input<typeof objectFields>;

/** 読んで確かめた後の形（cardId は CardId）。 */
export type ObjectFields = z.output<typeof objectFields>;

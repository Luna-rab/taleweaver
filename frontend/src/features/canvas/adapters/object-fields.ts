import { z } from "zod";

import { CardId } from "@/domain/value-objects/card-id";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { FRAME_COLORS } from "@/features/canvas/domain/frame-color";
import { DEFAULT_FRAME_SETTINGS } from "@/features/canvas/domain/frame-settings";
import { FRAME_SORTS } from "@/features/canvas/domain/frame-sort";
import { DEFAULT_INK, INK_COLORS } from "@/features/canvas/domain/ink";
import type { RawCanvasObject, RawObjectFields } from "@/features/canvas/domain/raw/raw-canvas";

/** キャンバスの上の位置。Yjs のドキュメント・クリップボード・awareness で共通に使う。 */
export const position = z.object({ x: z.number(), y: z.number() });
export const objectId = z.string().transform(CanvasObjectId);
// 重なり順を持つ前に書いたオブジェクトは、いちばん下にあるとみなす
const stackOrder = z.number().default(0);
// 枠を持つ前に書いたカードと束は、枠に入っていないとみなす
const inFrame = objectId.nullable().default(null);
// 新しい版のクライアントが足した知らない色の線とテキストは、決まった色で描く。線ごと読み飛ばして消えないようにするため
const ink = z.enum(INK_COLORS).catch(DEFAULT_INK);

/**
 * オブジェクトの id 以外の欄の形。Yjs のドキュメントとクリップボードから読んだ値を、これで確かめる。
 * どちらも他人や別のタブが書いた値なので、TypeScript の型を信じずに確かめる。
 */
const objectFields = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("card"),
    position,
    z: stackOrder,
    cardId: z.string().transform(CardId),
    // 束を持つ前に書いたカードは、束に入っていないとみなす
    pile: objectId.nullable().default(null),
    frame: inFrame,
  }),
  z.object({ kind: z.literal("pile"), position, z: stackOrder, frame: inFrame }),
  z.object({
    kind: z.literal("frame"),
    position,
    z: stackOrder,
    name: z.string(),
    // 色を持つ前に書いた枠と、新しい版のクライアントが足した知らない色は、決まった色で描く。
    // 知らない色で枠ごと読み飛ばすと、中のものが枠から出てしまうため
    color: z.enum(FRAME_COLORS).catch(DEFAULT_FRAME_SETTINGS.color),
    // 横の枚数と並び順を持つ前に書いた枠も、新しい枠と同じく並べる
    columns: z.number().int().min(1).nullable().catch(DEFAULT_FRAME_SETTINGS.columns),
    sort: z.enum(FRAME_SORTS).catch(DEFAULT_FRAME_SETTINGS.sort),
  }),
  z.object({
    kind: z.literal("stroke"),
    position,
    z: stackOrder,
    points: z
      .array(
        z.union([
          z.tuple([z.number(), z.number()]).readonly(),
          z.tuple([z.number(), z.number(), z.number()]).readonly(),
        ]),
      )
      .readonly(),
    ink,
    width: z.number(),
  }),
  z.object({
    kind: z.literal("text"),
    position,
    z: stackOrder,
    text: z.string(),
    width: z.number().nullable(),
    fontSize: z.number(),
    ink,
  }),
]) satisfies z.ZodType<RawObjectFields>;

/** 書くときの形（id はただの string）。 */
export type ObjectFieldsInput = z.input<typeof objectFields>;

/**
 * 読んだ値を確かめ、形が合えば 1 つ、合わなければ空の配列で返す。flatMap で、合わないものを読み飛ばすのに使う。
 * 知らない kind も形が合わないものとして読み飛ばす。新しい版のクライアントが足した種類で、全体を読めなくしないため。
 */
export function parseObjectFields(value: unknown): RawObjectFields[] {
  const parsed = objectFields.safeParse(value);
  return parsed.success ? [parsed.data] : [];
}

const withId = z.object({ id: objectId });

/** id を含めて読む。parseObjectFields と同じく、合わなければ空の配列で返す。 */
export function parseCanvasObject(value: unknown): RawCanvasObject[] {
  const id = withId.safeParse(value);
  return id.success
    ? parseObjectFields(value).map((fields) => ({ ...fields, id: id.data.id }))
    : [];
}

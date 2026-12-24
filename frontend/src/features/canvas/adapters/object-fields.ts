import { z } from "zod";

import { CardEditionId } from "@/domain/value-objects/card-edition-id";
import { CardId } from "@/domain/value-objects/card-id";
import { CARD_SIDES } from "@/domain/value-objects/card-side";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  DEFAULT_FRAME_SETTINGS,
  FRAME_COLORS,
  FRAME_SORTS,
} from "@/features/canvas/domain/frame-settings";
import { DEFAULT_INK, INK_COLORS } from "@/features/canvas/domain/ink";
import type { RawCanvasObject, RawObjectFields } from "@/features/canvas/domain/raw/raw-canvas";

/** キャンバスの上の位置。Yjs のドキュメント・クリップボード・awareness で共通に使う。 */
export const position = z.object({ x: z.number(), y: z.number() });
export const objectId = z.string().transform(CanvasObjectId);
/** 重なり順。 */
const stackOrder = z.number();
// 新しい版のクライアントが足した知らない色の線とテキストは、決まった色で描く。線ごと読み飛ばして消えないようにするため
const ink = z.enum(INK_COLORS).catch(DEFAULT_INK);

/** どのカードの、どのエディションの、どの面か。 */
export const cardFaceFields = {
  cardId: z.string().transform(CardId),
  editionId: z.string().transform(CardEditionId),
  side: z.enum(CARD_SIDES),
};

/**
 * オブジェクトの id 以外の欄の形。Yjs のドキュメントとクリップボードから読んだ値を、これで確かめる。
 * どちらも他人や別のタブが書いた値なので、TypeScript の型を信じずに確かめる。
 */
const objectFields = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("card"),
    position,
    z: stackOrder,
    ...cardFaceFields,
    count: z.number().int().min(1),
    frame: objectId.nullable(),
  }),
  z.object({
    kind: z.literal("frame"),
    position,
    z: stackOrder,
    name: z.string(),
    // 新しい版のクライアントが足した知らない色は、決まった色で描く。
    // 知らない色で枠ごと読み飛ばすと、中のカードが枠から出てしまうため
    color: z.enum(FRAME_COLORS).catch(DEFAULT_FRAME_SETTINGS.color),
    columns: z.number().int().min(1).nullable(),
    // 色と同じ理由で、知らない並び順の枠も読み飛ばさない。保存済みの枠には、今はない "name"（名前順）もある
    sort: z.enum(FRAME_SORTS).catch("auto"),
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

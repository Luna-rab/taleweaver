import { z } from "zod";

import type { CanvasObject } from "@/features/canvas/domain/model";
import {
  objectFields,
  type ObjectFields,
  type ObjectFieldsInput,
} from "@/features/canvas/object-fields";

/**
 * クリップボードに書く JSON の印。ほかのアプリでコピーした文字列や、ほかの形の JSON と見分ける。
 * navigator.clipboard.writeText で書けるのは文字列だけなので、JSON の文字列にして書く。
 */
const FORMAT = "taleweaver/canvas-objects";

const clipboard = z.object({ format: z.literal(FORMAT), objects: z.array(z.unknown()) });

/** コピーしたオブジェクトを、クリップボードに書く文字列にする。id は貼り付けるときに振り直すので書かない。 */
export function toClipboardText(objects: readonly CanvasObject[]): string {
  return JSON.stringify({ format: FORMAT, objects: objects.map(withoutId) });
}

function withoutId(object: CanvasObject): ObjectFieldsInput {
  const { id: _id, ...fields } = object;
  return fields;
}

/**
 * クリップボードの文字列から、貼り付けるオブジェクトを読む。このアプリがコピーした文字列でなければ null を返す。
 * 形が合わないオブジェクトと知らない kind のオブジェクトは読み飛ばす。ドキュメントを読むときと同じく、
 * 新しい版のクライアントでコピーした種類があっても、ほかのオブジェクトは貼り付けられるようにするため。
 */
export function fromClipboardText(text: string): ObjectFields[] | null {
  const parsed = clipboard.safeParse(parseJson(text));
  if (!parsed.success) return null;
  return parsed.data.objects.flatMap((o) => {
    const fields = objectFields.safeParse(o);
    return fields.success ? [fields.data] : [];
  });
}

/**
 * クリップボードを読み、このアプリがコピーしたオブジェクトを返す。なければ空の配列を返す。
 * ブラウザが読んでよいか尋ねることがある。断られたときも空の配列を返す。
 */
export async function readClipboardObjects(): Promise<ObjectFields[]> {
  const text = await navigator.clipboard.readText().catch((error: unknown) => {
    if (error instanceof DOMException && error.name === "NotAllowedError") return "";
    throw error;
  });
  return fromClipboardText(text) ?? [];
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

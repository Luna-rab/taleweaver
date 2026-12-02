import { z } from "zod";

import { parseObjectFields } from "@/features/canvas/adapters/object-fields";
import type { CanvasObject, ObjectFields } from "@/features/canvas/domain/model";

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

function withoutId(object: CanvasObject): ObjectFields {
  const { id: _id, ...fields } = object;
  return fields;
}

/**
 * クリップボードの文字列から、貼り付けるオブジェクトを読む。このアプリがコピーした文字列でなければ空の配列を返す。
 * 形が合わないオブジェクトと知らない kind のオブジェクトは読み飛ばし、ほかのオブジェクトは貼り付けられるようにする。
 */
export function fromClipboardText(text: string): ObjectFields[] {
  const parsed = clipboard.safeParse(parseJson(text));
  return parsed.success ? parsed.data.objects.flatMap(parseObjectFields) : [];
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** オブジェクトをクリップボードに書く。 */
export async function writeClipboardObjects(objects: readonly CanvasObject[]): Promise<void> {
  await navigator.clipboard.writeText(toClipboardText(objects));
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
  return fromClipboardText(text);
}

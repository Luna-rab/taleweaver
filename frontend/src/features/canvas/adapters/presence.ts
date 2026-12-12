import { z } from "zod";

import { objectId, position } from "@/features/canvas/adapters/object-fields";
import {
  type Guest,
  type Peer,
  type Presence,
  PRESENCE_COLORS,
} from "@/features/canvas/domain/presence";
import type { Awareness } from "@/infrastructure/collab/collab";

export const guestSchema = z.object({
  name: z.string(),
  color: z.enum(PRESENCE_COLORS),
}) satisfies z.ZodType<Guest>;

/** 他人のブラウザが書いた値なので、TypeScript の型を信じずに確かめる。 */
const presenceSchema = z.object({
  guest: guestSchema,
  cursor: position.nullable(),
  selection: z.array(objectId),
  dragging: z.array(z.object({ id: objectId, to: position })),
  // 編集中のテキストを配る前の版のクライアントは、何も編集していないとみなす。読み飛ばして人ごと消さないため
  editing: objectId.nullable().default(null),
}) satisfies z.ZodType<Presence>;

/**
 * 自分以外の人の状態を読む。形が合わない人は読み飛ばす。違う版のクライアントが開いていても、
 * ほかの人を見せられるようにするため。
 */
export function readOthers(awareness: Awareness): Peer[] {
  return [...awareness.getStates()].flatMap(([client, state]) => {
    if (client === awareness.clientID) return [];
    const parsed = presenceSchema.safeParse(state);
    return parsed.success ? [{ ...parsed.data, client }] : [];
  });
}

/** 自分の状態を書き、ほかの人に配る。 */
export function writeOwn(awareness: Awareness, presence: Presence): void {
  awareness.setLocalState(presence);
}

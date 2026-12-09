import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { FrameSettings } from "@/features/canvas/domain/frame-settings";
import type { Position } from "@/features/canvas/domain/position";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import type { TextSettings } from "@/features/canvas/domain/text-settings";
import { withoutUndefined } from "@/lib/without-undefined";

/**
 * オブジェクトの欄のうち、書き換えるものだけ。書かない欄は、他人が同時に変えても残る。
 * 種類の持たない欄は渡さない。Yjs には渡した欄をそのまま書くので、線に pile を書くといった余計な欄が残るため。
 */
export type ObjectPatch = {
  readonly id: CanvasObjectId;
  readonly position?: Position;
  readonly z?: number;
  readonly pile?: CanvasObjectId | null;
  readonly frame?: CanvasObjectId | null;
} & Partial<FrameSettings> &
  Partial<TextSettings>;

/** 1 回の操作でキャンバスに書く変更。まとめて 1 つの変更として他人に送り、元に戻すときも 1 回で戻す。 */
export type CanvasChange = {
  readonly add: readonly RawCanvasObject[];
  readonly update: readonly ObjectPatch[];
  readonly remove: readonly CanvasObjectId[];
};

export const noChange: CanvasChange = { add: [], update: [], remove: [] };

/** 2 つの変更を、a の後に b を書く 1 つの変更にする。同じ欄を両方が書けば b が残る。 */
export function combine(a: CanvasChange, b: CanvasChange): CanvasChange {
  return {
    add: [...a.add, ...b.add],
    update: [...a.update, ...b.update],
    remove: [...a.remove, ...b.remove],
  };
}

/** 変更を書いた後のキャンバス。書く前に、変更の結果を確かめるのに使う。 */
export function applyChange(raw: RawCanvas, change: CanvasChange): RawCanvas {
  const removed = new Set(change.remove);
  const patch = (o: RawCanvasObject): RawCanvasObject =>
    change.update
      .filter((p) => p.id === o.id)
      .reduce<RawCanvasObject>((acc, p) => {
        // 残りは枠かテキストの設定。設定を足しても、ここを直さずに書く
        const { id: _id, position, z, pile, frame, text, width, fontSize, ink, ...settings } = p;
        const patched = {
          ...acc,
          ...(position === undefined ? {} : { position }),
          ...(z === undefined ? {} : { z }),
        };
        // 種類の持たない欄は書かない
        switch (patched.kind) {
          case "card":
            return {
              ...patched,
              ...(pile === undefined ? {} : { pile }),
              ...(frame === undefined ? {} : { frame }),
            };
          case "pile":
            return { ...patched, ...(frame === undefined ? {} : { frame }) };
          case "frame":
            return { ...patched, ...withoutUndefined<FrameSettings>(settings) };
          case "text":
            return {
              ...patched,
              ...withoutUndefined<TextSettings>({ text, width, fontSize, ink }),
            };
          case "stroke":
            return patched;
        }
      }, o);
  return {
    objects: [...raw.objects, ...change.add].filter((o) => !removed.has(o.id)).map(patch),
  };
}

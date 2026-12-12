import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { withoutUndefined } from "@/lib/without-undefined";

/** 置いた後に書き換えない欄。カードが指すカードと、線の点。 */
type Fixed = "id" | "kind" | "cardId" | "points";

/**
 * 1 つのオブジェクトに書く変更。書き換える欄だけを持ち、書かない欄は、他人が同時に変えても残る。
 * 種類ごとに書ける欄が決まるので、線に pile を書くといった、種類の持たない欄を渡すと型のエラーになる。
 * kind は書くときに、Yjs に持っている種類と同じかを確かめるのに使い、書き換えはしない。
 */
type PatchOf<O> = O extends RawCanvasObject
  ? { readonly id: CanvasObjectId; readonly kind: O["kind"] } & Partial<Omit<O, Fixed>>
  : never;

export type ObjectPatch = PatchOf<RawCanvasObject>;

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
    change.update.filter((p) => p.id === o.id).reduce(patchObject, o);
  return {
    objects: [...raw.objects, ...change.add].filter((o) => !removed.has(o.id)).map(patch),
  };
}

/**
 * o に p の欄を重ねる。種類が違えば何も書かない（Yjs に書くときと同じ。adapters/canvas-document.ts）。
 * TypeScript は o と p の種類の組を追えないので、組ごとに確かめる。
 */
function patchObject(o: RawCanvasObject, p: ObjectPatch): RawCanvasObject {
  switch (o.kind) {
    case "card":
      return p.kind === "card" ? merge(o, p) : o;
    case "pile":
      return p.kind === "pile" ? merge(o, p) : o;
    case "frame":
      return p.kind === "frame" ? merge(o, p) : o;
    case "stroke":
      return p.kind === "stroke" ? merge(o, p) : o;
    case "text":
      return p.kind === "text" ? merge(o, p) : o;
  }
}

// p の id と kind は o と同じなので、重ねても変わらない
const merge = <O extends RawCanvasObject>(o: O, p: Partial<Omit<O, Fixed>>): O => ({
  ...o,
  ...withoutUndefined(p),
});

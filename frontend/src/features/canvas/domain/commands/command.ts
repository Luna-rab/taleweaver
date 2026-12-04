import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  addCard,
  addFrame,
  move,
  paste,
  recolorFrame,
  renameFrame,
} from "@/features/canvas/domain/commands/arrange";
import type { Move } from "@/features/canvas/domain/commands/move";
import { dissolve, drop, gather } from "@/features/canvas/domain/commands/pile";
import { remove } from "@/features/canvas/domain/commands/remove";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import type { Position } from "@/features/canvas/domain/position";
import type { CanvasChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";

// 何を書くか決める関数は、Yjs から読んだそのままの RawCanvas を受け取る。
// 重なり順は、描かない空の束も含めたすべての z と比べて決め、後片付け（tidy）は変更を当てた後の生の値を読み替え直すため。
// 判断には、受け取った値を interpretCanvas で読み替えた Canvas を使う。

/**
 * 画面からキャンバスに書く操作を頼む値。何を書くかは、書く直前の値を読んでから decide で決める。
 * 画面が見ている Canvas の値は入れず、id と位置だけを入れる。描いた後に他人の変更が届いていても、
 * 書く直前の値で決めるため。まだキャンバスにないものは例外で、貼り付けるもの（paste）はクリップボードから
 * 読んだ生の値で、枠の新しい名前（rename-frame）は打った文字列で、枠の色（recolor-frame）は選んだ色で渡す。
 */
export type Command =
  | { readonly kind: "add-card"; readonly cardId: CardId; readonly center: Position }
  | { readonly kind: "add-frame"; readonly at: Position }
  | { readonly kind: "rename-frame"; readonly id: CanvasObjectId; readonly name: string }
  | { readonly kind: "recolor-frame"; readonly id: CanvasObjectId; readonly color: FrameColor }
  | {
      readonly kind: "paste";
      readonly objects: readonly RawCanvasObject[];
      readonly at: Position | null;
    }
  | { readonly kind: "move"; readonly moves: readonly Move[] }
  | {
      readonly kind: "drop";
      readonly moves: readonly Move[];
      readonly point: Position;
      readonly armed: CanvasObjectId | null;
      /** ほかの人がドラッグしていて、束にする相手から外すもの。 */
      readonly locked: ReadonlySet<CanvasObjectId>;
    }
  | { readonly kind: "gather"; readonly ids: readonly CanvasObjectId[] }
  | { readonly kind: "dissolve"; readonly piles: readonly CanvasObjectId[] }
  | { readonly kind: "remove"; readonly ids: readonly CanvasObjectId[] };

/** 今の値と操作から、書く変更を決める。 */
export function decide(raw: RawCanvas, command: Command): CanvasChange {
  switch (command.kind) {
    case "add-card":
      return addCard(raw, command.cardId, command.center);
    case "add-frame":
      return addFrame(raw, command.at);
    case "rename-frame":
      return renameFrame(command.id, command.name);
    case "recolor-frame":
      return recolorFrame(command.id, command.color);
    case "paste":
      return paste(raw, command.objects, command.at);
    case "move":
      return move(raw, command.moves);
    case "drop":
      return drop(raw, command.moves, command.point, command.armed, command.locked);
    case "gather":
      return gather(raw, command.ids);
    case "dissolve":
      return dissolve(raw, command.piles);
    case "remove":
      return remove(raw, command.ids);
  }
}

import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import {
  addCard,
  addFrame,
  move,
  paste,
  recolorFrame,
  renameFrame,
  setFrameColumns,
  sortFrame,
} from "@/features/canvas/domain/commands/arrange";
import { addStroke, addText, editText } from "@/features/canvas/domain/commands/drawing";
import type { Move } from "@/features/canvas/domain/commands/move";
import { decrease, drop, gather, increase } from "@/features/canvas/domain/commands/pile";
import { remove } from "@/features/canvas/domain/commands/remove";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import type { FrameSort } from "@/features/canvas/domain/frame-sort";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { Position } from "@/features/canvas/domain/position";
import type { CanvasChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import type { InputPoint } from "@/features/canvas/domain/stroke";
import type { TextSettings } from "@/features/canvas/domain/text-settings";

// 何を書くか決める関数は、Yjs から読んだそのままの RawCanvas を受け取る。
// 重なり順は、描かない空の束も含めたすべての z と比べて決め、後片付け（tidy）は変更を当てた後の生の値を読み替え直すため。
// 判断には、受け取った値を interpretCanvas で読み替えた Canvas を使う。

/**
 * 画面からキャンバスに書く操作を頼む値。何を書くかは、書く直前の値を読んでから decide で決める。
 * 画面が見ている Canvas の値は入れず、id と位置だけを入れる。描いた後に他人の変更が届いていても、
 * 書く直前の値で決めるため。まだキャンバスにないものは例外で、貼り付けるもの（paste）はクリップボードから
 * 読んだ生の値で、枠の新しい名前（rename-frame）は打った文字列で、枠の色・横の枚数・並び順は選んだ値で渡す。
 * 描いた線は描いた点の列で、テキストは打った中身と選んだ設定で渡す。
 */
export type Command =
  | { readonly kind: "add-card"; readonly cardId: CardId; readonly center: Position }
  | { readonly kind: "add-frame"; readonly at: Position }
  | { readonly kind: "rename-frame"; readonly id: CanvasObjectId; readonly name: string }
  | { readonly kind: "recolor-frame"; readonly id: CanvasObjectId; readonly color: FrameColor }
  | {
      readonly kind: "set-frame-columns";
      readonly id: CanvasObjectId;
      readonly columns: number | null;
    }
  | { readonly kind: "sort-frame"; readonly id: CanvasObjectId; readonly sort: FrameSort }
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
      /** ほかの人がドラッグしていて、落とす先から外すもの。 */
      readonly locked: ReadonlySet<CanvasObjectId>;
    }
  | { readonly kind: "gather"; readonly ids: readonly CanvasObjectId[] }
  | { readonly kind: "increase"; readonly id: CanvasObjectId }
  | { readonly kind: "decrease"; readonly id: CanvasObjectId }
  | { readonly kind: "remove"; readonly ids: readonly CanvasObjectId[] }
  | {
      readonly kind: "add-stroke";
      readonly points: readonly InputPoint[];
      readonly ink: InkColor;
      readonly width: number;
    }
  | {
      readonly kind: "add-text";
      readonly id: CanvasObjectId;
      readonly at: Position;
      readonly settings: TextSettings;
    }
  | {
      readonly kind: "edit-text";
      readonly ids: readonly CanvasObjectId[];
      readonly settings: Partial<TextSettings>;
    };

/** 今の値と操作から、書く変更を決める。catalog は、枠の中のものを並べた位置を決めるのに使う。 */
export function decide(raw: RawCanvas, catalog: CardCatalog, command: Command): CanvasChange {
  switch (command.kind) {
    case "add-card":
      return addCard(raw, catalog, command.cardId, command.center);
    case "add-frame":
      return addFrame(raw, catalog, command.at);
    case "rename-frame":
      return renameFrame(command.id, command.name);
    case "recolor-frame":
      return recolorFrame(command.id, command.color);
    case "set-frame-columns":
      return setFrameColumns(raw, catalog, command.id, command.columns);
    case "sort-frame":
      return sortFrame(raw, catalog, command.id, command.sort);
    case "paste":
      return paste(raw, catalog, command.objects, command.at);
    case "move":
      return move(raw, catalog, command.moves);
    case "drop":
      return drop(raw, catalog, command.moves, command.point, command.locked);
    case "gather":
      return gather(raw, catalog, command.ids);
    case "increase":
      return increase(raw, catalog, command.id);
    case "decrease":
      return decrease(raw, catalog, command.id);
    case "remove":
      return remove(raw, catalog, command.ids);
    case "add-stroke":
      return addStroke(raw, command.points, command.ink, command.width);
    case "add-text":
      return addText(raw, command.id, command.at, command.settings);
    case "edit-text":
      return editText(raw, catalog, command.ids, command.settings);
  }
}

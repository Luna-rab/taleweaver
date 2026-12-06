// API（presentation/http/app.ts）が import する型。frontend の tsconfig が型をたどるので、
// このファイルは value object と queries の型だけを import する。手順の実装（board-commands.ts）は集約や
// subscriptions を通して node の型を引く。

import type { BoardId } from "../../domain/value-objects/board-id.js";
import type { CanvasId } from "../../domain/value-objects/canvas-id.js";
import type { BoardView } from "../queries/board-queries.js";

type Rejected = { readonly kind: "rejected"; readonly reason: string };
type NotFound = { readonly kind: "notFound" };
/** 読んだ後に、ほかの要求が同じボードを保存したか消したので、保存しなかった。 */
type Conflicted = { readonly kind: "conflicted" };

/** board は作った後のボード。 */
export type CreateBoardResult = { readonly kind: "created"; readonly board: BoardView } | Rejected;
/** board は名前を変えた後のボード。同じ名前で何も変えなかったときは、今のボード。 */
export type RenameBoardResult =
  | { readonly kind: "renamed"; readonly board: BoardView }
  | Rejected
  | NotFound
  | Conflicted;
/** 今の集約は削除を拒否しないが、共有したボードを持ち主だけが消せるようにするなど、拒否する規則を置きうる。 */
export type DeleteBoardResult = { readonly kind: "deleted" } | Rejected | NotFound | Conflicted;

/**
 * board は足した後のボード。canvasId は足したキャンバスで、写したときは写し。写したときの中身は、呼ぶ側が collab で写す。
 * 今の集約はキャンバスの追加を拒否しないが、数に上限を置くなど、拒否する規則を置きうる。
 */
export type AddCanvasResult =
  | { readonly kind: "added"; readonly board: BoardView; readonly canvasId: CanvasId }
  | Rejected
  | NotFound
  | Conflicted;
/** board は変えた後のボード。何も変えなかったときは、今のボード。 */
export type ChangeCanvasResult =
  | { readonly kind: "changed"; readonly board: BoardView }
  | Rejected
  | NotFound
  | Conflicted;

/**
 * API がボードを変えるときに呼ぶ手順。どれも 1 つのトランザクションで 1 つのボードだけを変える。
 * キャンバスの操作でボードが見つからなければ notFound、ボードにキャンバスがなければ集約が拒否して rejected を返す。
 */
export type BoardCommands = {
  create(name: string): Promise<CreateBoardResult>;
  rename(id: BoardId, name: string): Promise<RenameBoardResult>;
  remove(id: BoardId): Promise<DeleteBoardResult>;
  addCanvas(id: BoardId): Promise<AddCanvasResult>;
  renameCanvas(id: BoardId, canvasId: CanvasId, name: string): Promise<ChangeCanvasResult>;
  /** index は動かした後の並びでの位置（0 始まり）。 */
  moveCanvas(id: BoardId, canvasId: CanvasId, index: number): Promise<ChangeCanvasResult>;
  duplicateCanvas(id: BoardId, canvasId: CanvasId): Promise<AddCanvasResult>;
  removeCanvas(id: BoardId, canvasId: CanvasId): Promise<ChangeCanvasResult>;
};

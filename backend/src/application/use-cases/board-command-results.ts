// API（presentation/http/app.ts）が import する型。frontend の tsconfig が型をたどるので、
// このファイルは value object と queries の型だけを import する。手順の実装（board-commands.ts）は集約や
// subscriptions を通して node の型を引く。

import type { BoardId } from "../../domain/value-objects/board-id.js";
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

/** API がボードを変えるときに呼ぶ手順。どれも 1 つのトランザクションで 1 つのボードだけを変える。 */
export type BoardCommands = {
  create(name: string): Promise<CreateBoardResult>;
  rename(id: BoardId, name: string): Promise<RenameBoardResult>;
  remove(id: BoardId): Promise<DeleteBoardResult>;
};

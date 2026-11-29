import type { BoardId } from "../../value-objects/board-id.js";
import type { BoardName } from "../../value-objects/board-name.js";

export type BoardCreated = { readonly type: "BoardCreated"; readonly boardId: BoardId };

export type BoardRenamed = {
  readonly type: "BoardRenamed";
  readonly boardId: BoardId;
  readonly before: BoardName;
  readonly after: BoardName;
};

/** application は state を save ではなく repository の remove に渡し、行を消す。 */
export type BoardDeleted = { readonly type: "BoardDeleted"; readonly boardId: BoardId };

export type BoardEvent = BoardCreated | BoardRenamed | BoardDeleted;

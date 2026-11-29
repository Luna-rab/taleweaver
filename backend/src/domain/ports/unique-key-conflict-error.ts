import { SaveConflictError } from "./save-conflict-error.js";

/**
 * repository の save が、一意であるべき値（セットの sourceId と略号、面の sourceId と slug）を
 * ほかの行が持っているので保存しなかった。同じものを同時に登録したときや、取得元が値を別のカードに
 * 移したときに起きる。
 */
export class UniqueKeyConflictError extends SaveConflictError {
  override name = "UniqueKeyConflictError";

  constructor(constraint: string) {
    super(`一意制約 ${constraint} に当たったので保存しなかった`);
  }
}

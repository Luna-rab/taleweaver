import type { BoardId } from "../value-objects/board-id.js";
import type { CardEditionId } from "../value-objects/card-edition-id.js";
import type { CardId } from "../value-objects/card-id.js";
import type { CardSetId } from "../value-objects/card-set-id.js";
import type { ImageId } from "../value-objects/image-id.js";

/** 主キーを保存の前に決める。時刻順に並ぶ UUID v7 を返すこと。DB は主キーを振らない。 */
export interface IdGenerator {
  newBoardId(): BoardId;
  newCardId(): CardId;
  newCardEditionId(): CardEditionId;
  newCardSetId(): CardSetId;
  newImageId(): ImageId;
}

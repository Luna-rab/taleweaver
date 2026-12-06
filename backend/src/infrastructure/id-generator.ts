import { randomUUIDv7 } from "node:crypto";

import type { IdGenerator } from "../domain/ports/id-generator.js";
import { BoardId } from "../domain/value-objects/board-id.js";
import { CanvasId } from "../domain/value-objects/canvas-id.js";
import { CardEditionId } from "../domain/value-objects/card-edition-id.js";
import { CardId } from "../domain/value-objects/card-id.js";
import { CardSetId } from "../domain/value-objects/card-set-id.js";
import { ImageId } from "../domain/value-objects/image-id.js";

export class UuidV7IdGenerator implements IdGenerator {
  newBoardId(): BoardId {
    return BoardId(randomUUIDv7());
  }

  newCanvasId(): CanvasId {
    return CanvasId(randomUUIDv7());
  }

  newCardId(): CardId {
    return CardId(randomUUIDv7());
  }

  newCardEditionId(): CardEditionId {
    return CardEditionId(randomUUIDv7());
  }

  newCardSetId(): CardSetId {
    return CardSetId(randomUUIDv7());
  }

  newImageId(): ImageId {
    return ImageId(randomUUIDv7());
  }
}

import type { BoardId as BackendBoardId } from "@taleweaver/backend/api";

import { createBrand } from "@/lib/brand";

/** ボードの id。backend が振る。collab のドキュメントの名前にも使う。型は backend のもの。 */
export type BoardId = BackendBoardId;

export const BoardId = createBrand<BoardId>();

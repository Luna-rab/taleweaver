import { type QueryClient, useQuery } from "@tanstack/react-query";

import type { CanvasId } from "@/domain/value-objects/canvas-id";
import type { CardId } from "@/domain/value-objects/card-id";
import { readRawCanvas } from "@/features/canvas/adapters/canvas-document";
import { toCardCatalog } from "@/features/canvas/adapters/catalog";
import { type Canvas, interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { cardIdsOf } from "@/features/canvas/use-card-catalog";
import { loadCardsForDecoration } from "@/features/catalog/use-card";
import { readDocument } from "@/infrastructure/collab/collab";
import type { Card } from "@/infrastructure/http/catalog";

/** 縮小した絵に描くもの。cards に、取得元から消えたカードは入らない。 */
type CanvasThumbnailData = {
  readonly canvas: Canvas;
  readonly cards: ReadonlyMap<CardId, Card>;
};

/**
 * 縮小した絵にするために、キャンバスの今の中身を 1 回だけ読む。開いたままにしないので、その後の変更は届かない。
 * 飾りなので、読み込み中も、読めなかったときも、描画を止めずに undefined を返す。
 */
export function useCanvasThumbnail(canvasId: CanvasId): CanvasThumbnailData | undefined {
  return useQuery({
    queryKey: ["canvas", "thumbnail", canvasId],
    queryFn: ({ client }) => readThumbnail(client, canvasId),
    // ほかの画面から戻るたびに、見えているボードの数だけ collab につなぎ直さない
    refetchOnWindowFocus: false,
  }).data;
}

async function readThumbnail(
  client: QueryClient,
  canvasId: CanvasId,
): Promise<CanvasThumbnailData> {
  const raw = await readDocument(canvasId, readRawCanvas);
  const cards = await loadCardsForDecoration(client, cardIdsOf(raw));
  return { canvas: interpretCanvas(raw, toCardCatalog(cards)), cards };
}

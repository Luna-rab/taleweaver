import { Suspense } from "react";

import { BoardCanvas } from "@/features/board/components/board-canvas";
import { useCards } from "@/features/catalog/use-card";

/** 試しに、カタログの先頭のカードを並べる。 */
const SAMPLE = { limit: 8, offset: 0 };

export function BoardPage() {
  return (
    <div className="relative flex-1">
      <div className="absolute inset-0">
        <Suspense fallback={<p className="p-6 text-muted-foreground">読み込み中…</p>}>
          <SampleBoard />
        </Suspense>
      </div>
    </div>
  );
}

function SampleBoard() {
  const cards = useCards(SAMPLE);
  return <BoardCanvas cardIds={cards.items.map((card) => card.id)} />;
}

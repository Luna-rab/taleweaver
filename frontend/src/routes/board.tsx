import { Suspense } from "react";
import { Link, useParams } from "react-router";

import { useBoard } from "@/features/board/use-boards";
import { CanvasView } from "@/features/canvas/components/canvas-view";

export function BoardPage() {
  const { id = "" } = useParams();

  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">読み込み中…</p>}>
      <OpenedBoard key={id} id={id} />
    </Suspense>
  );
}

/** ボードの名前は backend から、中身は collab から読む。backend にないボードは collab につながない。 */
function OpenedBoard({ id }: { id: string }) {
  const board = useBoard(id);

  if (board === null) {
    return (
      <div className="flex flex-col gap-2 p-6">
        <p>ボードがない。消されたか、URL が違う。</p>
        <Link to="/boards" className="text-sm underline">
          ボードの一覧へ
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-4 border-b px-6 py-2">
        <Link to="/boards" className="text-sm text-muted-foreground hover:underline">
          ボードの一覧
        </Link>
        <h1 className="font-semibold">{board.name}</h1>
      </div>
      <div className="relative flex-1">
        <div className="absolute inset-0">
          <CanvasView boardId={board.id} />
        </div>
      </div>
    </div>
  );
}

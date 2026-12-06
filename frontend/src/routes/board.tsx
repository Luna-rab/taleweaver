import { Suspense } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { Link, useParams } from "react-router";

import { Button } from "@/components/ui/button";
import { type BoardId, parseBoardId } from "@/domain/value-objects/board-id";
import { useBoard } from "@/features/board/use-boards";
import { CanvasView } from "@/features/canvas/components/canvas-view";
import { useRetryCards } from "@/features/catalog/use-card";

export function BoardPage() {
  const { id = "" } = useParams();
  const boardId = parseBoardId(id);
  if (boardId === null) return <NoBoard />;

  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">読み込み中…</p>}>
      <OpenedBoard key={boardId} id={boardId} />
    </Suspense>
  );
}

function NoBoard() {
  return (
    <div className="flex flex-col gap-2 p-6">
      <p>ボードがない。削除されたか、URL が違う。</p>
      <Link to="/boards" className="text-sm underline">
        ボードの一覧へ
      </Link>
    </div>
  );
}

function CanvasError({ resetErrorBoundary }: FallbackProps) {
  return (
    <div className="flex flex-col items-start gap-2 p-6">
      <p>ボードに置いたカードを読めなかった。</p>
      <Button variant="outline" onClick={resetErrorBoundary}>
        読み直す
      </Button>
    </div>
  );
}

/** ボードの名前は backend から、中身は collab から読む。backend にないボードは collab につながない。 */
function OpenedBoard({ id }: { id: BoardId }) {
  const board = useBoard(id);
  const retryCards = useRetryCards();
  if (board === null) return <NoBoard />;

  return (
    <div className="flex flex-1 flex-col">
      {/* 一覧からこのボードへ降りてきた道筋を、/ で区切って 1 行に並べる */}
      <div className="flex h-11 shrink-0 items-center gap-2.5 border-b border-black/6 px-6 text-sm">
        <Link to="/boards" className="text-neutral-500 transition-colors hover:text-neutral-900">
          ボードの一覧
        </Link>
        <span aria-hidden className="text-neutral-300">
          /
        </span>
        <h1 className="truncate font-semibold tracking-tight">{board.name}</h1>
      </div>
      <div className="relative flex-1">
        <div className="absolute inset-0">
          {/* 置いたカードを 1 枚でも読めないとキャンバスは描けないので、キャンバスだけをエラーの表示に替える */}
          <ErrorBoundary onReset={retryCards} FallbackComponent={CanvasError}>
            <CanvasView boardId={board.id} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}

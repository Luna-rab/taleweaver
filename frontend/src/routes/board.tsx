import { BookOpenIcon, PlayingCardsIcon, SlidersHorizontalIcon } from "lucide-react";
import { Suspense } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { Link, Navigate, useParams } from "react-router";

import { SidePanelLayout } from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import { SidebarProvider } from "@/components/ui/sidebar";
import { type BoardId, parseBoardId } from "@/domain/value-objects/board-id";
import { parseCanvasId } from "@/domain/value-objects/canvas-id";
import { canvasPath } from "@/features/board/canvas-path";
import { CanvasList, CanvasListOpener } from "@/features/board/components/canvas-list";
import { useBoard } from "@/features/board/use-boards";
import { AddCardPanel } from "@/features/canvas/components/add-card-panel";
import { CanvasView } from "@/features/canvas/components/canvas-view";
import { CardPlacementProvider } from "@/features/canvas/components/card-placement-provider";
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
      <p>キャンバスに置いたカードを読めなかった。</p>
      <Button variant="outline" onClick={resetErrorBoundary}>
        読み直す
      </Button>
    </div>
  );
}

/**
 * ボードの名前とキャンバスの一覧は backend から、キャンバスの中身は collab から読む。backend にないボードは collab につながない。
 * URL のキャンバスがボードにないとき（URL にない・ほかの人が削除した）は、最初のキャンバスを開き直す。
 */
function OpenedBoard({ id }: { id: BoardId }) {
  const board = useBoard(id);
  const { canvasId = "" } = useParams();
  const retryCards = useRetryCards();
  if (board === null) return <NoBoard />;

  const wanted = parseCanvasId(canvasId);
  const current = board.canvases.find((c) => c.id === wanted);
  // ボードは必ず 1 つ以上のキャンバスを持つ（backend の Board 集約）
  if (current === undefined) {
    return <Navigate replace to={canvasPath(board.id, board.canvases[0]!.id)} />;
  }

  return (
    // 高さを画面に合わせて決める。レイアウトの main は中身に合わせて伸びるので、決めないと右のパネルの中身
    // （カードを探す結果）の高さまで伸び、パネルの中ではなくページ全体がスクロールする
    <SidebarProvider className="h-[calc(100svh-var(--header-height))] min-h-0">
      <CanvasList board={board} current={current.id} />
      <CardPlacementProvider>
        <div className="min-w-0 flex-1">
          <SidePanelLayout
            main={
              <>
                <div className="absolute inset-0">
                  {/* 置いたカードを 1 枚でも読めないとキャンバスは描けないので、キャンバスだけをエラーの表示に替える */}
                  <ErrorBoundary onReset={retryCards} FallbackComponent={CanvasError}>
                    <CanvasView key={current.id} canvasId={current.id} />
                  </ErrorBoundary>
                </div>
                <CanvasListOpener />
              </>
            }
            tabs={[
              {
                value: "add-card",
                label: "カードを追加",
                icon: PlayingCardsIcon,
                content: <AddCardPanel />,
              },
              // 動きを確かめるための仮のタブ
              {
                value: "rules",
                label: "ルール",
                icon: BookOpenIcon,
                content: <p className="p-4 text-sm">ルールのタブ（仮）</p>,
              },
              {
                value: "settings",
                label: "設定",
                icon: SlidersHorizontalIcon,
                content: <p className="p-4 text-sm">設定のタブ（仮）</p>,
              },
            ]}
          />
        </div>
      </CardPlacementProvider>
    </SidebarProvider>
  );
}

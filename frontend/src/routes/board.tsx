import { Suspense } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";

import { LoadError } from "@/components/status-message";
import { SidebarProvider } from "@/components/ui/sidebar";
import { type BoardId, parseBoardId } from "@/domain/value-objects/board-id";
import { parseCanvasId } from "@/domain/value-objects/canvas-id";
import { canvasPath } from "@/features/board/canvas-path";
import {
  CanvasList,
  CanvasListOpener,
  CanvasListSidebar,
  CanvasListSkeleton,
} from "@/features/board/components/canvas-list";
import { useBoard, useBoardMissing } from "@/features/board/use-boards";
import { AddCardPanel } from "@/features/canvas/components/add-card-panel";
import { CanvasBackdrop, CanvasLoading } from "@/features/canvas/components/canvas-loading";
import { CanvasView } from "@/features/canvas/components/canvas-view";
import { CardDetailsPanel } from "@/features/canvas/components/card-details-panel";
import { CardPlacementProvider } from "@/features/canvas/components/card-placement-provider";
import { FloatingPanelArea } from "@/features/canvas/components/floating-panel";
import type { ViewedCard } from "@/features/canvas/domain/viewed-card";
import { useCardDetails } from "@/features/canvas/use-card-details";
import { useRetryCards } from "@/features/catalog/use-card";
import type { Board } from "@/infrastructure/http/boards";
import { BoardNotFoundPage } from "@/routes/not-found";

export function BoardPage() {
  const { id = "" } = useParams();
  const boardId = parseBoardId(id);
  if (boardId === null) return <BoardNotFoundPage />;
  return <BoardScreen id={boardId} />;
}

/**
 * ボードの名前とキャンバスの一覧は backend から、キャンバスの中身は collab から読む。backend にないボードは collab につながない。
 * 画面の枠（左の一覧・「カードを追加」のパネル）は読む前から描き、ボードを読む間は一覧とキャンバスの場所だけを読み込み中の形にする。
 * 読み終えても画面の形が変わらず、読む間に「カードを追加」のパネルで打った言葉も消えないため。
 * ボードがないと分かったら、枠ごと替える。ID の形が違うときと同じ画面にするため。
 */
function BoardScreen({ id: boardId }: { id: BoardId }) {
  // キャンバスを替えても開いたままにするため、キャンバスの外に持つ
  const details = useCardDetails();
  if (useBoardMissing(boardId)) return <BoardNotFoundPage />;

  return (
    // 高さを画面に合わせて決める。レイアウトの main は中身に合わせて伸びるので、決めないと「カードを追加」のパネルの中身
    // （カードを探す結果）の高さまで伸び、パネルの中ではなくページ全体がスクロールする
    <SidebarProvider className="h-[calc(100svh-var(--header-height))] min-h-0">
      <CanvasListSidebar>
        <Suspense fallback={<CanvasListSkeleton />}>
          <BoardCanvasList key={boardId} id={boardId} />
        </Suspense>
      </CanvasListSidebar>
      <CardPlacementProvider>
        {/* ボードを、暗い地に置いた 1 枚の板に見せる。左の一覧を開いている間は、一覧の右の余白があるので空けない */}
        <FloatingPanelArea className="mr-2 mb-2 ml-2 min-w-0 flex-1 md:peer-data-[state=expanded]:ml-0">
          <div className="light absolute inset-0 overflow-hidden rounded-xl bg-canvas text-foreground">
            <Suspense fallback={<CanvasLoading />}>
              <BoardCanvas key={boardId} id={boardId} onOpenCard={details.open} />
            </Suspense>
          </div>
          <CanvasListOpener />
          <AddCardPanel />
          <CardDetailsPanel {...details} />
        </FloatingPanelArea>
      </CardPlacementProvider>
    </SidebarProvider>
  );
}

function CanvasError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <CanvasBackdrop>
      <LoadError
        title={t("canvas.loadError")}
        description={t("common.waitAndRetry")}
        variant="card"
        onRetry={resetErrorBoundary}
      />
    </CanvasBackdrop>
  );
}

/** URL が指すキャンバス。ボードにないとき（URL にない・ほかの人が削除した）は undefined。 */
function wantedCanvas(board: Board, canvasId: string) {
  const wanted = parseCanvasId(canvasId);
  return board.canvases.find((c) => c.id === wanted);
}

/** 左のサイドバーの中身。ボードがなければ、BoardScreen が枠ごと替えるので何も出さない。 */
function BoardCanvasList({ id }: { id: BoardId }) {
  const board = useBoard(id);
  const { canvasId = "" } = useParams();
  if (board === null) return null;
  // URL のキャンバスがないときは、真ん中が最初のキャンバスへ移すので、移った先を選んでいるものとして出す
  const current = wantedCanvas(board, canvasId) ?? board.canvases[0]!;
  return <CanvasList board={board} current={current.id} />;
}

/**
 * 真ん中のキャンバス。URL のキャンバスがボードにないときは、最初のキャンバスを開き直す。
 * ボードがなければ、BoardScreen が枠ごと替えるので何も出さない。
 */
function BoardCanvas({ id, onOpenCard }: { id: BoardId; onOpenCard: (card: ViewedCard) => void }) {
  const board = useBoard(id);
  const { canvasId = "" } = useParams();
  const retryCards = useRetryCards();
  if (board === null) return null;

  const current = wantedCanvas(board, canvasId);
  // ボードは必ず 1 つ以上のキャンバスを持つ（backend の Board 集約）
  if (current === undefined) {
    return <Navigate replace to={canvasPath(board.id, board.canvases[0]!.id)} />;
  }

  return (
    // 置いたカードを 1 枚でも読めないとキャンバスは描けないので、キャンバスだけをエラーの表示に替える
    <ErrorBoundary onReset={retryCards} FallbackComponent={CanvasError}>
      <CanvasView key={current.id} canvasId={current.id} onOpenCard={onOpenCard} />
    </ErrorBoundary>
  );
}

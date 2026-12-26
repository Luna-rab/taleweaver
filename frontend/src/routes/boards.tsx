import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import {
  BoardList,
  BoardListSkeleton,
  CreateBoardButton,
} from "@/features/board/components/board-list";
import { CanvasThumbnail } from "@/features/canvas/components/canvas-thumbnail";

export function BoardsPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-10 pb-16">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("nav.boards")}</h1>
        <CreateBoardButton />
      </div>
      <Suspense fallback={<BoardListSkeleton />}>
        <BoardList>
          {/* ボードは必ず 1 つ以上のキャンバスを持つ（backend の Board 集約） */}
          {(board) => <CanvasThumbnail canvasId={board.canvases[0]!.id} />}
        </BoardList>
      </Suspense>
    </div>
  );
}

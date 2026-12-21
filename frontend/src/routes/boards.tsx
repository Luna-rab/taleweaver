import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { BoardList, BoardListSkeleton } from "@/features/board/components/board-list";

export function BoardsPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold">{t("nav.boards")}</h1>
      <Suspense fallback={<BoardListSkeleton />}>
        <BoardList />
      </Suspense>
    </div>
  );
}

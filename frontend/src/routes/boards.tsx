import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { BoardList, BoardListSkeleton } from "@/features/board/components/board-list";

export function BoardsPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pt-14 pb-16">
      <h1 className="text-[28px] leading-none font-semibold tracking-[-0.03em]">
        {t("nav.boards")}
      </h1>
      <Suspense fallback={<BoardListSkeleton />}>
        <BoardList />
      </Suspense>
    </div>
  );
}

import { Suspense } from "react";

import { BoardList } from "@/features/board/components/board-list";

export function BoardsPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold">ボード</h1>
      <Suspense fallback={<p className="text-muted-foreground">読み込み中…</p>}>
        <BoardList />
      </Suspense>
    </div>
  );
}

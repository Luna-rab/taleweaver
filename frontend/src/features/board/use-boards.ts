import { useMutation, useSuspenseQuery } from "@tanstack/react-query";

import type { BoardId } from "@/domain/value-objects/board-id";
import {
  createBoard,
  deleteBoard,
  fetchBoard,
  fetchBoards,
  renameBoard,
  type Board,
  type BoardPage,
  type Page,
  type WriteResult,
} from "@/infrastructure/http/boards";

/** ボードを 1 ページ読む。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useBoards(page: Page): BoardPage {
  return useSuspenseQuery({
    queryKey: ["board", "boards", page],
    queryFn: () => fetchBoards(page),
  }).data;
}

/** ボードを 1 つ読む。ないときは null。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useBoard(id: BoardId): Board | null {
  return useSuspenseQuery({
    queryKey: ["board", "board", id],
    queryFn: () => fetchBoard(id),
  }).data;
}

/**
 * 書き込みを送り、送り終えたらボードの一覧と 1 件のキャッシュをすべて読み直させる。error は直前の書き込みが断られた理由か、送れなかった理由。
 * 断られたときも読み直させる。409・404 は、読んでいたボードが古いことを示すため。
 */
function useWrite<V, T>(write: (variables: V) => Promise<WriteResult<T>>) {
  const mutation = useMutation({
    mutationFn: write,
    onSettled: (_data, _error, _variables, _onMutateResult, { client }) =>
      client.invalidateQueries({ queryKey: ["board"] }),
  });
  return {
    run: mutation.mutate,
    pending: mutation.isPending,
    error: mutation.data?.ok === false ? mutation.data.error : (mutation.error?.message ?? null),
  };
}

export function useCreateBoard() {
  return useWrite((name: string) => createBoard(name));
}

export function useRenameBoard() {
  return useWrite(({ id, name }: { id: BoardId; name: string }) => renameBoard(id, name));
}

export function useDeleteBoard() {
  return useWrite((id: BoardId) => deleteBoard(id));
}

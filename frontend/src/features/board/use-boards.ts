import { useMutation, useSuspenseQuery } from "@tanstack/react-query";

import type { BoardId } from "@/domain/value-objects/board-id";
import type { CanvasId } from "@/domain/value-objects/canvas-id";
import { copyDocument } from "@/infrastructure/collab/collab";
import {
  addCanvas,
  createBoard,
  deleteBoard,
  deleteCanvas,
  duplicateCanvas,
  fetchBoard,
  fetchBoards,
  moveCanvas,
  renameBoard,
  renameCanvas,
  type AddedCanvas,
  type Board,
  type BoardPage,
  type Page,
  type WriteError,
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
 * 書き込みを送り、送り終えたらボードの一覧と 1 件のキャッシュをすべて読み直させる。error は直前の書き込みが断られた理由か、送れなければ failed。
 * 断られたときも読み直させる。409・404 は、読んでいたボードが古いことを示すため。
 * boardOf を渡すと、返ったボードを読み直す前にキャッシュへ入れる。足したキャンバスへ移るとき、
 * 読み直す前のボードにそのキャンバスがないと、画面が最初のキャンバスへ戻すため。
 */
function useWrite<V, T>(
  write: (variables: V) => Promise<WriteResult<T>>,
  boardOf?: (value: T) => Board,
) {
  const mutation = useMutation({
    mutationFn: write,
    onSuccess: (result, _variables, _onMutateResult, { client }) => {
      if (!result.ok || boardOf === undefined) return;
      const board = boardOf(result.value);
      client.setQueryData(["board", "board", board.id], board);
    },
    onSettled: (_data, _error, _variables, _onMutateResult, { client }) =>
      client.invalidateQueries({ queryKey: ["board"] }),
  });
  const refused = mutation.data?.ok === false ? mutation.data.error : null;
  const error: WriteError | "failed" | null = mutation.isError ? "failed" : refused;
  return { run: mutation.mutate, pending: mutation.isPending, error };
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

type CanvasTarget = { readonly id: BoardId; readonly canvasId: CanvasId };

const itself = (board: Board) => board;
const addedBoard = (added: AddedCanvas) => added.board;

export function useAddCanvas() {
  return useWrite((id: BoardId) => addCanvas(id), addedBoard);
}

export function useRenameCanvas() {
  return useWrite(
    ({ id, canvasId, name }: CanvasTarget & { readonly name: string }) =>
      renameCanvas(id, canvasId, name),
    itself,
  );
}

export function useMoveCanvas() {
  return useWrite(
    ({ id, canvasId, index }: CanvasTarget & { readonly index: number }) =>
      moveCanvas(id, canvasId, index),
    itself,
  );
}

/** backend に写しを作らせてから、写し元の中身を collab で写す（docs/board.md の「複製」）。 */
export function useDuplicateCanvas() {
  return useWrite(async ({ id, canvasId }: CanvasTarget) => {
    const result = await duplicateCanvas(id, canvasId);
    if (result.ok) await copyDocument(canvasId, result.value.canvasId);
    return result;
  }, addedBoard);
}

export function useDeleteCanvas() {
  return useWrite(({ id, canvasId }: CanvasTarget) => deleteCanvas(id, canvasId), itself);
}

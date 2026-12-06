import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useBoards,
  useCreateBoard,
  useDeleteBoard,
  useRenameBoard,
} from "@/features/board/use-boards";
import type { Board } from "@/infrastructure/http/boards";

const LIMIT = 50;

/** ボードの一覧と、作る・名前を変える・消す操作。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function BoardList() {
  const [offset, setOffset] = useState(0);
  const page = useBoards({ limit: LIMIT, offset });

  return (
    <div className="flex flex-col gap-4">
      <CreateBoardForm />
      {page.total === 0 ? (
        <p className="text-muted-foreground">ボードはまだない。</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {page.items.map((board) => (
            <BoardRow key={board.id} board={board} />
          ))}
        </ul>
      )}
      {page.total > LIMIT && (
        <div className="flex items-center gap-2 text-sm">
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => setOffset(offset - LIMIT)}
          >
            前へ
          </Button>
          <span>
            {offset + 1}〜{offset + page.items.length} / {page.total}
          </span>
          <Button
            variant="outline"
            disabled={offset + LIMIT >= page.total}
            onClick={() => setOffset(offset + LIMIT)}
          >
            次へ
          </Button>
        </div>
      )}
    </div>
  );
}

/** 作ったら、そのボードを開く。 */
function CreateBoardForm() {
  const [name, setName] = useState("");
  const create = useCreateBoard();
  const navigate = useNavigate();

  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        create.run(name, {
          onSuccess: (result) => {
            if (result.ok) void navigate(`/boards/${result.value.id}`);
          },
        });
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label="新しいボードの名前"
          placeholder="新しいボードの名前"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={create.pending}>
          作る
        </Button>
      </div>
      {create.error && <p className="text-sm text-destructive">{create.error}</p>}
    </form>
  );
}

function BoardRow({ board }: { board: Board }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteBoard();

  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      {editing ? (
        <RenameForm board={board} onDone={() => setEditing(false)} />
      ) : (
        <div className="flex items-center gap-2">
          <Link to={`/boards/${board.id}`} className="flex-1 font-medium hover:underline">
            {board.name}
          </Link>
          <span className="text-sm text-muted-foreground">
            {new Date(board.createdAt).toLocaleString()}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            名前を変更
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={remove.pending}
            onClick={() => setConfirming(true)}
          >
            削除
          </Button>
        </div>
      )}
      {/* 削除したボードを戻す機能はないので、確かめてから削除する */}
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        name={board.name}
        description="すべてのキャンバスも消え、戻せません。"
        onConfirm={() => remove.run(board.id)}
      />
      {remove.error && <p className="text-sm text-destructive">{remove.error}</p>}
    </li>
  );
}

function RenameForm({ board, onDone }: { board: Board; onDone: () => void }) {
  const [name, setName] = useState<string>(board.name);
  const rename = useRenameBoard();

  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        rename.run(
          { id: board.id, name },
          {
            onSuccess: (result) => {
              if (result.ok) onDone();
            },
          },
        );
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label="ボードの名前"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <Button type="submit" size="sm" disabled={rename.pending}>
          保存
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          やめる
        </Button>
      </div>
      {rename.error && <p className="text-sm text-destructive">{rename.error}</p>}
    </form>
  );
}

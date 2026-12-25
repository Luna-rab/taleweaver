import { cn } from "cn";
import { SquareDashedIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { LoadingRegion } from "@/components/loading";
import { StatusMessage } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useBoards,
  useCreateBoard,
  useDeleteBoard,
  useRenameBoard,
} from "@/features/board/use-boards";
import type { Board } from "@/infrastructure/http/boards";

const LIMIT = 50;

/** ボードの行をまとめる 1 枚の板。 */
const SHEET = "divide-y overflow-hidden rounded-xl bg-card inset-ring inset-ring-border";

const ROW = "flex h-14 items-center gap-2 pr-4 pl-4";

/** ボードの一覧と、作る・名前を変える・消す操作。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function BoardList() {
  const { t } = useTranslation();
  const [offset, setOffset] = useState(0);
  const page = useBoards({ limit: LIMIT, offset });

  return (
    <div className="flex flex-col gap-4">
      <CreateBoardForm />
      {page.total === 0 ? (
        <div className={SHEET}>
          <StatusMessage
            icon={SquareDashedIcon}
            title={t("board.empty.title")}
            description={t("board.empty.description")}
          />
        </div>
      ) : (
        <ul className={SHEET}>
          {page.items.map((board) => (
            <BoardRow key={board.id} board={board} />
          ))}
        </ul>
      )}
      {page.total > LIMIT && (
        <div className="flex items-center justify-center gap-3 text-[13px] text-muted-foreground tabular-nums">
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => setOffset(offset - LIMIT)}
          >
            {t("common.prev")}
          </Button>
          <span>
            {t("board.page", {
              from: offset + 1,
              to: offset + page.items.length,
              total: page.total,
            })}
          </span>
          <Button
            variant="outline"
            disabled={offset + LIMIT >= page.total}
            onClick={() => setOffset(offset + LIMIT)}
          >
            {t("common.next")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** 一覧を読み終えるまで、BoardList と同じ形で、作る欄とボードの行の代わりに出す。 */
export function BoardListSkeleton() {
  return (
    <LoadingRegion className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Skeleton className="h-10 flex-1" />
        <Skeleton className="h-10 w-16" />
      </div>
      <ul className={SHEET}>
        {/* 名前の長さはボードごとに違うので、行ごとに幅を変える */}
        {["w-48", "w-32", "w-56"].map((width) => (
          <li key={width} className={ROW}>
            <Skeleton className="mr-3 h-6 w-9 rounded" />
            <div className="flex-1">
              <Skeleton className={cn("h-4", width)} />
            </div>
            <Skeleton className="h-4 w-64" />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}

/** 作ったら、そのボードを開く。 */
function CreateBoardForm() {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const create = useCreateBoard();
  const navigate = useNavigate();

  return (
    <form
      className="flex flex-col gap-2"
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
          aria-label={t("board.newName")}
          placeholder={t("board.newName")}
          className="h-10 px-3.5"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" className="h-10 px-5" disabled={create.pending}>
          {t("board.create")}
        </Button>
      </div>
      <WriteErrorText error={create.error} />
    </form>
  );
}

function BoardRow({ board }: { board: Board }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteBoard();

  return (
    <li className="transition-colors hover:bg-foreground/3">
      {editing ? (
        <RenameForm board={board} onDone={() => setEditing(false)} />
      ) : (
        <div className={ROW}>
          <BoardThumbnail />
          <Link
            to={`/boards/${board.id}`}
            className="min-w-0 flex-1 truncate rounded-sm text-[15px] font-medium tracking-[-0.01em] outline-none hover:text-foil focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {board.name}
          </Link>
          <span className="mr-3 text-[13px] text-muted-foreground tabular-nums">
            {t("board.createdAt", { date: new Date(board.createdAt) })}
          </span>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            {t("common.rename")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            // 行ごとに赤い字が並ぶと一覧より目立つので、押そうとしたときだけ赤くする
            className="hover:text-destructive dark:hover:border-destructive dark:hover:bg-destructive/15"
            disabled={remove.pending}
            onClick={() => setConfirming(true)}
          >
            {t("common.delete")}
          </Button>
        </div>
      )}
      {/* 削除したボードを戻す機能はないので、確かめてから削除する */}
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        name={board.name}
        description={t("board.deleteWarning")}
        onConfirm={() => remove.run(board.id)}
      />
      <WriteErrorText error={remove.error} className="px-4 pb-3" />
    </li>
  );
}

/** ボードの行の頭に置く、カードを 3 枚並べた小さな白いボードの絵。中身は表さない。 */
function BoardThumbnail() {
  return (
    <span
      aria-hidden
      className="mr-3 flex h-6 w-9 shrink-0 items-center justify-center gap-0.75 rounded bg-canvas"
    >
      <span className="h-2.5 w-1.75 rounded-[1.5px] bg-print-ink/85" />
      <span className="h-2.5 w-1.75 rounded-[1.5px] bg-print-ink/45" />
      <span className="h-2.5 w-1.75 rounded-[1.5px] bg-print-ink/25" />
    </span>
  );
}

function RenameForm({ board, onDone }: { board: Board; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState<string>(board.name);
  const rename = useRenameBoard();

  return (
    <form
      className="flex min-h-14 flex-col justify-center gap-1 pr-4 pl-3"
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
      <div className="flex items-center gap-2">
        <Input
          aria-label={t("board.name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <Button type="submit" size="sm" disabled={rename.pending}>
          {t("board.save")}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          {t("board.stopRenaming")}
        </Button>
      </div>
      <WriteErrorText error={rename.error} />
    </form>
  );
}

function WriteErrorText({
  error,
  className,
}: {
  error: ReturnType<typeof useCreateBoard>["error"];
  className?: string;
}) {
  const { t } = useTranslation();
  if (error === null) return null;
  return (
    <p className={cn("text-[13px] text-destructive", className)}>
      {t(`board.writeError.${error}`)}
    </p>
  );
}

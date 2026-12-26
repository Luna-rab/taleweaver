import { cn } from "cn";
import { EllipsisIcon, PencilIcon, PlusIcon, SquareDashedIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { LabeledTooltip } from "@/components/labeled-tooltip";
import { LoadingRegion } from "@/components/loading";
import { SCREEN_POPUP } from "@/components/screen-control";
import { StatusMessage } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useBoards,
  useCreateBoard,
  useDeleteBoard,
  useRenameBoard,
} from "@/features/board/use-boards";
import type { Board } from "@/infrastructure/http/boards";

const LIMIT = 50;

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4";

/** 開いた画面のボードと同じ、暗い地に置いた白い板。 */
const SHEET = "light rounded-xl bg-canvas text-foreground";

/** 板の上側の、ボードの絵を出すところ。 */
const PICTURE = "aspect-video border-b p-2";

const CAPTION = "flex flex-col gap-1 px-4 pt-2.5 pb-3";

/**
 * ボードの一覧と、名前を変える・消す操作。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。
 * children は、ボードの絵を描く関数。絵は canvas の feature が描き、board からは import できないので受け取る。
 */
export function BoardList({ children }: { children: (board: Board) => ReactNode }) {
  const { t } = useTranslation();
  const [offset, setOffset] = useState(0);
  const page = useBoards({ limit: LIMIT, offset });

  if (page.total === 0) {
    return (
      <div className={cn(SHEET, "flex min-h-72")}>
        <StatusMessage
          icon={SquareDashedIcon}
          title={t("board.empty.title")}
          description={t("board.empty.description")}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <ul className={GRID}>
        {page.items.map((board) => (
          <BoardTile key={board.id} board={board}>
            {children(board)}
          </BoardTile>
        ))}
      </ul>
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

/** 一覧を読み終えるまで、BoardList と同じ形で出す。 */
export function BoardListSkeleton() {
  return (
    <LoadingRegion>
      <ul className={GRID}>
        {/* 名前の長さはボードごとに違うので、板ごとに幅を変える */}
        {["w-36", "w-24", "w-40"].map((width) => (
          <li key={width} className={SHEET}>
            <div className={PICTURE} />
            <div className={CAPTION}>
              <Skeleton className={cn("my-0.5 h-5", width)} />
              <Skeleton className="h-4 w-28" />
            </div>
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}

/** 押すとダイアログを開き、名前を付けてボードを作るボタン。 */
export function CreateBoardButton() {
  const { t } = useTranslation();
  return (
    <Dialog>
      <LabeledTooltip
        label={t("board.createTitle")}
        render={
          <DialogTrigger render={<Button className="size-10 rounded-full" />}>
            <PlusIcon className="size-5" />
          </DialogTrigger>
        }
      />
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t("board.createTitle")}</DialogTitle>
        </DialogHeader>
        <CreateBoardForm />
      </DialogContent>
    </Dialog>
  );
}

/** 作ったら、そのボードを開く。Dialog の中に置く。閉じると外れるので、開き直すと打った名前もエラーも消える。 */
function CreateBoardForm() {
  const { t } = useTranslation();
  const id = useId();
  const [name, setName] = useState("");
  const create = useCreateBoard();
  const navigate = useNavigate();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.run(name, {
          onSuccess: (result) => {
            if (result.ok) void navigate(`/boards/${result.value.id}`);
          },
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>{t("board.name")}</Label>
        <Input id={id} className="h-9" value={name} onChange={(e) => setName(e.target.value)} />
        <WriteErrorText error={create.error} />
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("common.cancel")}
        </DialogClose>
        <Button type="submit" disabled={create.pending}>
          {t("board.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** 押すとボードを開き、右クリックか「…」でメニューを開く。children はボードの絵。 */
function BoardTile({ board, children }: { board: Board; children: ReactNode }) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteBoard();
  const actions = { onRename: () => setRenaming(true), onRemove: () => setConfirming(true) };

  return (
    <li>
      {/* 名前を打っている間は、ブラウザの右クリックのメニューを出す */}
      <ContextMenu disabled={renaming}>
        <ContextMenuTrigger className={cn(SHEET, "relative")}>
          <div className={PICTURE}>{children}</div>
          <div className={CAPTION}>
            {renaming ? (
              <NameInput board={board} onDone={() => setRenaming(false)} />
            ) : (
              <>
                <Link
                  to={`/boards/${board.id}`}
                  // 板のどこを押しても開くよう、after を板の全体に広げる
                  className="mr-7 truncate text-[15px] leading-6 font-semibold tracking-[-0.01em] outline-none after:absolute after:inset-0 after:rounded-xl after:outline-offset-2 after:outline-selection hover:after:bg-foreground/4 focus-visible:after:outline-3"
                >
                  {board.name}
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="absolute right-3 bottom-8 rounded-full text-muted-foreground"
                        aria-label={t("board.menu", { name: board.name })}
                      />
                    }
                  >
                    <EllipsisIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className={cn(SCREEN_POPUP, "w-auto min-w-44")}>
                    <BoardMenuItems parts={DROPDOWN_PARTS} {...actions} />
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <WriteErrorText error={remove.error} />
            <div className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>{t("board.canvases", { count: board.canvases.length })}</span>
              <span>{t("board.createdAt", { date: new Date(board.createdAt) })}</span>
            </div>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className={cn(SCREEN_POPUP, "min-w-44")}>
          <BoardMenuItems parts={CONTEXT_PARTS} {...actions} />
        </ContextMenuContent>
      </ContextMenu>
      {/* 削除したボードを戻す機能はないので、確かめてから削除する */}
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        name={board.name}
        description={t("board.deleteWarning")}
        onConfirm={() => remove.run(board.id)}
      />
    </li>
  );
}

const DROPDOWN_PARTS = { Item: DropdownMenuItem, Separator: DropdownMenuSeparator };
const CONTEXT_PARTS = { Item: ContextMenuItem, Separator: ContextMenuSeparator };

/** ボードのメニューの項目。「…」と右クリックで同じ項目を出すので、どちらのメニューの部品で描くかを parts で受ける。 */
function BoardMenuItems({
  parts: { Item, Separator },
  onRename,
  onRemove,
}: {
  parts: typeof DROPDOWN_PARTS | typeof CONTEXT_PARTS;
  onRename: () => void;
  /** 削除を選んだとき。確かめるのは呼ぶ側。 */
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Item onClick={onRename}>
        <PencilIcon />
        {t("common.rename")}
      </Item>
      <Separator />
      <Item variant="destructive" onClick={onRemove}>
        <Trash2Icon />
        {t("common.delete")}
      </Item>
    </>
  );
}

/** 名前を変える欄。Enter か欄の外を押すと保存し、Esc でやめる。断られたら、打った名前を残して理由を出す。 */
function NameInput({ board, onDone }: { board: Board; onDone: () => void }) {
  const { t } = useTranslation();
  const rename = useRenameBoard();
  return (
    <>
      <Input
        aria-label={t("board.name")}
        // 名前を打ち始めても文字が動かないよう、欄の余白と枠の分だけ外へ広げる
        className="-mx-2.25 -my-1 h-8 w-auto px-2 font-semibold tracking-[-0.01em] md:text-[15px]"
        defaultValue={board.name}
        ref={(input) => input?.select()}
        readOnly={rename.pending}
        onBlur={(event) => {
          const name = event.currentTarget.value;
          if (name === board.name) onDone();
          else
            rename.run(
              { id: board.id, name },
              {
                onSuccess: (result) => {
                  if (result.ok) onDone();
                },
              },
            );
        }}
        onKeyDown={(event) => {
          // 日本語の変換を決める Enter と、やめる Esc では閉じない
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") event.currentTarget.value = board.name;
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }}
      />
      <WriteErrorText error={rename.error} className="mt-2" />
    </>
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

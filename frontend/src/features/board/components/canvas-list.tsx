import {
  CopyIcon,
  EllipsisIcon,
  PanelLeftIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { LoadingRegion } from "@/components/loading";
import { SCREEN_OPENER } from "@/components/screen-control";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import type { CanvasId } from "@/domain/value-objects/canvas-id";
import { canvasPath } from "@/features/board/canvas-path";
import {
  useAddCanvas,
  useDeleteCanvas,
  useDuplicateCanvas,
  useMoveCanvas,
  useRenameCanvas,
} from "@/features/board/use-boards";
import type { AddedCanvas, Board, WriteResult } from "@/infrastructure/http/boards";
import { reorderIndex } from "@/lib/reorder";
import { cn } from "@/lib/utils";

type Canvas = Board["canvases"][number];

/** 読み込み中と読み終えた後で下の一覧がずれないよう、高さを決めておく。 */
const HEADER = "h-9 shrink-0 flex-row items-center gap-1 py-1";

/**
 * 画面の左に開閉できるサイドバー。中に CanvasList か CanvasListSkeleton を置く。SidebarProvider の中に置く。
 * shadcn の Sidebar は画面の上端から下端まで固定で置くので、ヘッダーの高さ（Layout の --header-height）だけ下げる。
 */
export function CanvasListSidebar({ children }: { children: ReactNode }) {
  return (
    <Sidebar className="top-(--header-height) h-[calc(100svh-var(--header-height))]! group-data-[side=left]:border-r-0">
      {children}
    </Sidebar>
  );
}

/**
 * ボードの名前と、キャンバスの一覧。CanvasListSidebar の中に置く。
 * 押すとそのキャンバスを開き、ドラッグで並べ替え、右クリックか「…」でメニューを開く。
 * 足す・写すと、できたキャンバスを開く。開いているキャンバスを削除すると、その後ろ（なければ前）のキャンバスを開く。
 */
export function CanvasList({ board, current }: { board: Board; current: CanvasId }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const add = useAddCanvas();
  const rename = useRenameCanvas();
  const move = useMoveCanvas();
  const duplicate = useDuplicateCanvas();
  const remove = useDeleteCanvas();
  const [renaming, setRenaming] = useState<CanvasId | null>(null);
  /** 削除してよいか確かめているキャンバス。 */
  const [confirming, setConfirming] = useState<Canvas | null>(null);
  /** ドラッグしているキャンバスの位置と、離すと入る場所（動かす前の並びで、その番目の前。長さなら末尾）。 */
  const [drag, setDrag] = useState<{ readonly from: number; readonly slot: number } | null>(null);
  const error = [add, rename, move, duplicate, remove].find((w) => w.error !== null)?.error;
  const open = (canvasId: CanvasId) => void navigate(canvasPath(board.id, canvasId));
  const openAdded = {
    onSuccess: (result: WriteResult<AddedCanvas>) => {
      if (result.ok) open(result.value.canvasId);
    },
  };
  const last = board.canvases.length - 1;

  const removeCanvas = (canvas: Canvas) => {
    // 開いているキャンバスなら、送る前に、削除した後にその位置へ来るキャンバスを開く。
    // 削除し終えてから開くと、その前に画面が「URL のキャンバスがない」として最初のキャンバスへ移り、
    // この一覧も外れて、削除し終えたときの処理が呼ばれない。断られたときは、開いたキャンバスのまま残る
    const i = board.canvases.indexOf(canvas);
    const next = board.canvases[i + 1] ?? board.canvases[i - 1];
    if (canvas.id === current && next !== undefined) open(next.id);
    remove.run({ id: board.id, canvasId: canvas.id });
  };

  return (
    <>
      <SidebarHeader className={HEADER}>
        {/* 左端を、下のキャンバスの見出しにそろえる */}
        <h1 className="min-w-0 flex-1 truncate px-2 text-[15px] font-semibold tracking-[-0.01em] text-sidebar-foreground">
          {board.name}
        </h1>
        <SidebarTrigger
          aria-label={t("canvasList.close")}
          className="shrink-0 text-muted-foreground"
        />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("canvasList.title")}</SidebarGroupLabel>
          <SidebarGroupAction
            aria-label={t("canvasList.add")}
            disabled={add.pending}
            onClick={() => add.run(board.id, openAdded)}
          >
            <PlusIcon />
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu
              onDragOver={(event) => {
                if (drag === null) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (drag === null) return;
                const index = reorderIndex(drag.from, drag.slot);
                const dragged = board.canvases[drag.from];
                setDrag(null);
                if (dragged !== undefined && index !== drag.from) {
                  move.run({ id: board.id, canvasId: dragged.id, index });
                }
              }}
            >
              {board.canvases.map((canvas, i) => (
                <CanvasRow
                  key={canvas.id}
                  boardId={board.id}
                  canvas={canvas}
                  active={canvas.id === current}
                  removable={board.canvases.length > 1}
                  renaming={renaming === canvas.id}
                  dropBefore={drag?.slot === i}
                  dropAfter={i === last && drag?.slot === last + 1}
                  onRenaming={(on) => setRenaming(on ? canvas.id : null)}
                  onRename={(name) => rename.run({ id: board.id, canvasId: canvas.id, name })}
                  onDuplicate={() =>
                    duplicate.run({ id: board.id, canvasId: canvas.id }, openAdded)
                  }
                  onRemove={() => setConfirming(canvas)}
                  onDragStart={() => setDrag({ from: i, slot: i })}
                  onDragOverHalf={(lower) => {
                    const slot = lower ? i + 1 : i;
                    // dragover は止まっていても続けて届くので、場所が変わったときだけ描き直す
                    if (drag !== null && drag.slot !== slot) setDrag({ ...drag, slot });
                  }}
                  onDragEnd={() => setDrag(null)}
                />
              ))}
            </SidebarMenu>
            {error && (
              <p className="px-2 pt-2 text-xs text-destructive">{t(`board.writeError.${error}`)}</p>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {/* 削除したキャンバスを戻す機能はないので、確かめてから削除する */}
      <ConfirmDeleteDialog
        open={confirming !== null}
        onOpenChange={(on) => {
          if (!on) setConfirming(null);
        }}
        name={confirming?.name ?? ""}
        description={t("canvasList.deleteWarning")}
        onConfirm={() => {
          if (confirming !== null) removeCanvas(confirming);
        }}
      />
    </>
  );
}

function CanvasRow({
  boardId,
  canvas,
  active,
  removable,
  renaming,
  dropBefore,
  dropAfter,
  onRenaming,
  onRename,
  onDuplicate,
  onRemove,
  onDragStart,
  onDragOverHalf,
  onDragEnd,
}: {
  boardId: Board["id"];
  canvas: Canvas;
  active: boolean;
  removable: boolean;
  renaming: boolean;
  /** 離すとこの行の前に入る。 */
  dropBefore: boolean;
  /** 離すとこの行の後ろ（末尾）に入る。 */
  dropAfter: boolean;
  onRenaming: (on: boolean) => void;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onDragStart: () => void;
  /** ポインターが行の上半分なら false、下半分なら true。 */
  onDragOverHalf: (lower: boolean) => void;
  onDragEnd: () => void;
}) {
  const { t } = useTranslation();
  const actions = { removable, onRename: () => onRenaming(true), onDuplicate, onRemove };
  return (
    <>
      {/* 行のどこを右クリックしても、「…」と同じメニューを開く。名前を打っている間は、ブラウザの右クリックのメニューを出す */}
      <ContextMenu disabled={renaming}>
        <ContextMenuTrigger
          render={
            <SidebarMenuItem
              className={cn(
                // 離すと入る場所に線を引く
                "before:absolute before:inset-x-1 before:-top-px before:z-10 before:h-0.5 before:rounded-full before:bg-selection",
                "after:absolute after:inset-x-1 after:-bottom-px after:z-10 after:h-0.5 after:rounded-full after:bg-selection",
                !dropBefore && "before:hidden",
                !dropAfter && "after:hidden",
              )}
              draggable={!renaming}
              onDragStart={(event) => {
                // Firefox は何か載せないとドラッグを始めない
                event.dataTransfer.setData("text/plain", canvas.name);
                event.dataTransfer.effectAllowed = "move";
                onDragStart();
              }}
              onDragOver={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                onDragOverHalf(event.clientY > box.top + box.height / 2);
              }}
              onDragEnd={onDragEnd}
            />
          }
        >
          {renaming ? (
            <SidebarInput
              aria-label={t("canvasList.name")}
              // 名前を打ち始めても文字が横に動かないよう、行の余白（pl-4）から枠の 1px を引いた分を空ける
              className="h-8 pl-3.75 md:text-[13px]"
              defaultValue={canvas.name}
              ref={(input) => input?.select()}
              onBlur={(event) => {
                if (event.currentTarget.value !== canvas.name) onRename(event.currentTarget.value);
                onRenaming(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") event.currentTarget.value = canvas.name;
                if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
              }}
            />
          ) : (
            <SidebarMenuButton
              isActive={active}
              aria-current={active ? "page" : undefined}
              // 開いているキャンバスは、左の端に、行と同じ高さの線を立てて示す
              className="relative pl-4 text-[13px] text-muted-foreground before:absolute before:inset-y-0 before:left-0 before:w-1 data-active:before:bg-selection"
              render={<Link to={canvasPath(boardId, canvas.id)} draggable={false} />}
              onDoubleClick={() => onRenaming(true)}
            >
              <span>{canvas.name}</span>
            </SidebarMenuButton>
          )}
          {!renaming && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuAction
                    showOnHover
                    aria-label={t("canvasList.menu", { name: canvas.name })}
                  />
                }
              >
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" className="w-auto">
                <CanvasMenuItems parts={DROPDOWN_PARTS} {...actions} />
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </ContextMenuTrigger>
        <ContextMenuContent className="w-auto">
          <CanvasMenuItems parts={CONTEXT_PARTS} {...actions} />
        </ContextMenuContent>
      </ContextMenu>
    </>
  );
}

const DROPDOWN_PARTS = { Item: DropdownMenuItem, Separator: DropdownMenuSeparator };
const CONTEXT_PARTS = { Item: ContextMenuItem, Separator: ContextMenuSeparator };

/**
 * キャンバスのメニューの項目。「…」のメニューと右クリックのメニューで同じ項目を出すので、
 * どちらのメニューの部品で描くかを parts で受ける。
 */
function CanvasMenuItems({
  parts: { Item, Separator },
  removable,
  onRename,
  onDuplicate,
  onRemove,
}: {
  parts: typeof DROPDOWN_PARTS | typeof CONTEXT_PARTS;
  /** 最後の 1 つは削除できないので、削除の項目を押せなくする。 */
  removable: boolean;
  onRename: () => void;
  onDuplicate: () => void;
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
      <Item onClick={onDuplicate}>
        <CopyIcon />
        {t("canvasList.duplicate")}
      </Item>
      <Separator />
      <Item variant="destructive" disabled={!removable} onClick={onRemove}>
        <Trash2Icon />
        {t("common.delete")}
      </Item>
    </>
  );
}

/** ボードを読み終えるまで、CanvasList と同じ形で、名前とキャンバスの一覧の代わりに出す。CanvasListSidebar の中に置く。 */
export function CanvasListSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingRegion className="contents">
      <SidebarHeader className={HEADER}>
        <Skeleton className="mx-2 h-5 w-32" />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("canvasList.title")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {Array.from({ length: 3 }, (_, i) => (
                <SidebarMenuItem key={i}>
                  <SidebarMenuSkeleton className="pl-4" />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </LoadingRegion>
  );
}

/**
 * サイドバーを閉じている間、キャンバスの左上に出す、サイドバーを開くボタン。キャンバスの上に重ねて置く。
 * 開閉のボタンはサイドバーの中にあり、閉じると見えなくなるため。
 * 位置か大きさを変えたら、指で使う端末で右隣に並べるボタン（canvas の history-buttons.tsx）の余白も直す。
 */

export function CanvasListOpener() {
  const { t } = useTranslation();
  const { state, isMobile, toggleSidebar } = useSidebar();
  if (!isMobile && state === "expanded") return null;
  return (
    <button
      type="button"
      aria-label={t("canvasList.open")}
      className={cn(SCREEN_OPENER, "top-4 left-4 size-10")}
      onClick={toggleSidebar}
    >
      <PanelLeftIcon aria-hidden className="size-4" />
    </button>
  );
}

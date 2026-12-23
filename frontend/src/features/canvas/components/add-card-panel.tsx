import { Autocomplete } from "@base-ui/react/autocomplete";
import { cn } from "cn";
import {
  PlayingCardsIcon,
  SearchIcon,
  SearchXIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, type RefObject, Suspense, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import { Loading, LoadingRegion } from "@/components/loading";
import { SCREEN_OPENER } from "@/components/screen-control";
import { LoadError, StatusMessage } from "@/components/status-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AddCardFilterFields,
  AddCardFilterFieldsSkeleton,
} from "@/features/canvas/components/add-card-filter";
import { CarriedCardCursor } from "@/features/canvas/components/carried-card-cursor";
import { FloatingPanel } from "@/features/canvas/components/floating-panel";
import { useAddCardOpen } from "@/features/canvas/use-add-card-panel";
import { usePlaceCard } from "@/features/canvas/use-card-placement";
import { useCarryCard } from "@/features/canvas/use-carry-card";
import { CardImage } from "@/features/catalog/components/card-image";
import { CardSearch } from "@/features/catalog/components/card-search";
import { CardSearchEmpty, CardSearchItem } from "@/features/catalog/components/card-search-list";
import { CardSearchMore } from "@/features/catalog/components/card-search-more";
import { CardSearchTotal } from "@/features/catalog/components/card-search-total";
import { SearchFilterChips } from "@/features/catalog/components/search-filter/chips";
import {
  SearchFilterClear,
  SearchFilterCount,
} from "@/features/catalog/components/search-filter/clear";
import { useRetryCatalog } from "@/features/catalog/use-card";
import {
  type CardSearchResult,
  useCardSearch,
  useCardSearchFilter,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";
import { PHRASE_LENGTH } from "@/infrastructure/http/card-filter";

type TileProps = {
  /** カードをドラッグしているか。 */
  carrying: boolean;
  onCarryStart: ReturnType<typeof useCarryCard>["start"];
  /** パネルの全体（結果の板と、開いていれば条件の板）。大きな画像をこの外に出す。 */
  panel: RefObject<HTMLDivElement | null>;
};

/** 板の見出しの帯。つかむとパネルが動く。上の端につまみを描いてつかめることを示し、その分だけ上の余白を広く取る。 */
const HANDLE =
  "relative flex shrink-0 cursor-grab border-b border-black/10 p-3 pt-5 touch-none select-none active:cursor-grabbing before:absolute before:top-2 before:left-1/2 before:h-1 before:w-9 before:-translate-x-1/2 before:rounded-full before:bg-black/15";

/** タイル 1 枚の最小の幅（px）。パネルの最小の幅でも 2 列並び、カードの名前が読める大きさ。 */
const MIN_TILE_WIDTH = 124;

/**
 * 要素の幅に並べるタイルの列の数。パネルの幅を変えると数え直す。1 列より減らさない。
 * 行は JavaScript で組む（矢印キーの上下で移る先が行から決まる）ので、CSS の auto-fill では数えられない。
 */
function useColumns(element: RefObject<HTMLElement | null>) {
  const [columns, setColumns] = useState(2);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setColumns(Math.max(1, Math.floor(entry!.contentRect.width / MIN_TILE_WIDTH))),
    );
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, [element]);
  return columns;
}

/** 列の幅をそろえて並べる格子。 */
const columnsStyle = (columns: number) => ({
  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
});

/**
 * カードを探してキャンバスに足す、右のパネル。検索欄と結果の板をキャンバスに浮かせ、条件の板はその横に開いて、
 * 結果を見ながら選べるようにする。キャンバスを囲む relative の要素の子に置き、キャンバスの後に並べる。
 * React Flow の中には入れない。キャンバスを替えると作り直されて打った言葉が消え、パネルの上でのドラッグやホイール、
 * キーもキャンバスの操作として届くため。
 *
 * 矢印キーでカードを選び、Enter かクリックで、キャンバスのパネルに隠れていない範囲の中央に置く。
 * キャンバスへドラッグすれば、離した位置に置く。ドラッグしている間は、キャンバスの上と同じ大きさのカードを
 * カーソルに付けて描く。
 * キャンバスを開いていない（読み込み中・読めなかった）ときは、選んでも何もしない。検索欄と結果は消さない。
 * キャンバスを替えるたびに一瞬置けなくなるので、消すと打った言葉が消え、注意書きを出すとちらつくため。
 * 読めなかったことは、キャンバスの側がエラーの表示で知らせる。
 */
export function AddCardPanel() {
  const { t } = useTranslation();
  const placeCard = usePlaceCard();
  const carry = useCarryCard();
  // 矢印キーで選んだときのスクロールをなめらかにするか。キーを 1 回押すと true、長押しで繰り返すと false、
  // 結果をポインターで押すと false
  const [smoothScroll, setSmoothScroll] = useState(false);
  // 検索欄で Enter を押している間は true。選んでいるタイルを押し込んだ形にする
  const [enterHeld, setEnterHeld] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results);
  const retryCatalog = useRetryCatalog();
  const [open, setOpen] = useAddCardOpen();
  const [filterOpen, setFilterOpen] = useState(false);
  // 条件を外すボタン（チップの ×・すべて解除）は、押すと消えるか押せなくなり、フォーカスが body に落ちる。
  // そのまま打った Backspace で、キャンバスで選んでいるカードが消えないよう、検索欄に移す
  const keepFocusInPanel = () => input.current?.focus({ preventScroll: true });
  return (
    <CardSearch
      limit={24}
      mode="infinite"
      onSelect={(cardId) => placeCard(cardId, panel.current!.getBoundingClientRect())}
    >
      <SearchAutocomplete>
        {!open && (
          <AddCardOpener
            onClick={() => {
              // 隠れている間はフォーカスを移せないので、先に板を出してから検索欄に移す
              flushSync(() => setOpen(true));
              keepFocusInPanel();
            }}
          />
        )}
        <FloatingPanel
          panel={panel}
          label={t("cardSearch.addCard")}
          open={open}
          aside={
            filterOpen ? (
              <FilterSheet
                keepFocusInPanel={keepFocusInPanel}
                onClose={() => setFilterOpen(false)}
              />
            ) : null
          }
        >
          <div data-panel-handle className={cn(HANDLE, "flex-col gap-2")}>
            <div className="flex items-center gap-1">
              <InputGroup className="h-9 min-w-0 flex-1 border-transparent bg-black/5">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <Autocomplete.Input
                  ref={input}
                  render={<InputGroupInput />}
                  aria-label={t("cardSearch.name")}
                  placeholder={t("cardSearch.name")}
                  maxLength={PHRASE_LENGTH}
                  onKeyDown={(event) => {
                    setSmoothScroll(!event.repeat);
                    if (event.key !== "Enter") return;
                    setEnterHeld(true);
                    // 長押しで繰り返される Enter は Base UI に渡さず、同じカードを何枚も置かないようにする
                    if (event.repeat) event.preventBaseUIHandler();
                  }}
                  onKeyUp={(event) => {
                    if (event.key === "Enter") setEnterHeld(false);
                  }}
                  // 押したまま検索欄の外へ移ると keyup が届かない
                  onBlur={() => setEnterHeld(false)}
                />
                <InputGroupAddon align="inline-end">
                  <Autocomplete.Clear
                    aria-label={t("cardSearch.clearName")}
                    render={<InputGroupButton size="icon-xs" />}
                  >
                    <XIcon />
                  </Autocomplete.Clear>
                  <FilterButton open={filterOpen} onClick={() => setFilterOpen(!filterOpen)} />
                </InputGroupAddon>
              </InputGroup>
              <LabeledTooltip
                label={t("cardSearch.close")}
                render={
                  <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
                    <XIcon />
                  </Button>
                }
              />
            </div>
            {filterOpen ? null : (
              <SearchFilterChips className="flex flex-wrap gap-1" onClick={keepFocusInPanel}>
                {(chip) => (
                  <Badge
                    key={chip.field}
                    variant="secondary"
                    className="h-6 max-w-full gap-0.5 rounded-lg bg-black/5 pr-0.5"
                  >
                    <span className="truncate">
                      {chip.label}: {chip.text}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("cardFilter.remove", { field: chip.label })}
                      className="size-5 rounded-full"
                      onClick={chip.remove}
                    >
                      <XIcon className="size-3" />
                    </Button>
                  </Badge>
                )}
              </SearchFilterChips>
            )}
          </div>
          {/*
            矢印キーで選んだときのスクロールは、Base UI が behavior を指定せずに scrollIntoView を呼ぶので、
            スクロールする要素の scroll-behavior: smooth でなめらかになる。
            smooth にするのはキーで動かしている間だけにする。scroll-behavior は scrollTop への代入にもかかり、
            Base UI のスクロールバーはドラッグ中に scrollTop へ代入し続けるので、つまみがポインターに追いつかなくなる。
            長押しの間も smooth を切る。キーが繰り返されるたびに動きが始め直しになり、選んでいるタイルに
            スクロールが追いつかず、タイルが見えている範囲の外にはみ出すため。
            shadcn の ScrollArea はスクロールする要素に className を渡せないので、外から子に当てる
          */}
          <div
            data-smooth-scroll={smoothScroll || undefined}
            data-enter-held={enterHeld || undefined}
            // スクロールバーは押したイベントを親へ伝えないので、捕捉のうちに受ける
            onPointerDownCapture={() => {
              setSmoothScroll(false);
              // タイルとスクロールバーはフォーカスを取らないので、キャンバスを押した後に押すと、フォーカスがキャンバスに残る
              keepFocusInPanel();
            }}
            // タイルの間を押すと、ブラウザが mousedown でフォーカスを一覧（tabindex="-1"）へ移し、検索欄から外れるので止める
            onMouseDown={(event) => event.preventDefault()}
            className="min-h-0 flex-1 motion-safe:data-smooth-scroll:**:data-[slot=scroll-area-viewport]:scroll-smooth"
          >
            <ScrollArea className="h-full">
              <div
                ref={results}
                className="flex flex-col gap-2 p-3 pt-2 text-sm text-muted-foreground"
              >
                {/* 読めなかったときに、検索欄とキャンバスまでエラーの表示に替えないよう、ここで受ける */}
                <ErrorBoundary onReset={retryCatalog} FallbackComponent={CardSearchError}>
                  <Suspense fallback={<TilesSkeleton columns={columns} />}>
                    <CardSearchTotal className="text-xs" />
                    <CardSearchEmpty>
                      <StatusMessage
                        icon={SearchXIcon}
                        title={t("cardSearch.noResults.title")}
                        description={t("cardSearch.noResults.description")}
                        variant="panel"
                      />
                    </CardSearchEmpty>
                    <Tiles
                      columns={columns}
                      carrying={carry.carrying !== null}
                      onCarryStart={carry.start}
                      panel={panel}
                    />
                    {/* 目印は続きがある間ずっと置くので、読み込み中の表示は読み足している間だけ見せる */}
                    <CardSearchMore className="py-2 text-center not-data-loading:invisible">
                      <Loading />
                    </CardSearchMore>
                  </Suspense>
                </ErrorBoundary>
              </div>
            </ScrollArea>
          </div>
        </FloatingPanel>
      </SearchAutocomplete>
      {carry.carrying !== null && <CarriedCardCursor carrying={carry.carrying} />}
    </CardSearch>
  );
}

/** 条件の板の中身。見出しの下の欄だけをスクロールする。 */
function FilterSheet({
  keepFocusInPanel,
  onClose,
}: {
  /** フォーカスを検索欄に移す。 */
  keepFocusInPanel: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const retryCatalog = useRetryCatalog();
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      // 見出し・余白・スクロールバーはフォーカスを取らないので、押した後もフォーカスが欄の外にあれば検索欄に移す。
      // ブラウザがフォーカスを移すのは pointerdown の後なので待つ。スクロールバーは親へ伝えないので捕捉で受ける
      onPointerDownCapture={(event) => {
        const sheet = event.currentTarget;
        setTimeout(() => {
          if (!sheet.contains(document.activeElement)) keepFocusInPanel();
        });
      }}
    >
      <div data-panel-handle className={cn(HANDLE, "items-center")}>
        <h2 className="flex-1 text-sm font-medium text-foreground">{t("cardSearch.filter")}</h2>
        <SearchFilterClear render={<Button variant="ghost" size="sm" />} onClick={keepFocusInPanel}>
          {t("cardSearch.clearAll")}
        </SearchFilterClear>
        <LabeledTooltip
          label={t("cardSearch.closeFilter")}
          render={
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                onClose();
                keepFocusInPanel();
              }}
            >
              <XIcon />
            </Button>
          }
        />
      </div>
      <ScrollArea className="min-h-0">
        <div className="p-3">
          <ErrorBoundary onReset={retryCatalog} FallbackComponent={FilterOptionsError}>
            <Suspense fallback={<AddCardFilterFieldsSkeleton />}>
              <AddCardFilterFields />
            </Suspense>
          </ErrorBoundary>
        </div>
      </ScrollArea>
    </div>
  );
}

function FilterOptionsError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <LoadError
      title={t("cardSearch.optionsLoadError")}
      variant="panel"
      onRetry={resetErrorBoundary}
    />
  );
}

function CardSearchError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <LoadError
      title={t("cardSearch.loadError")}
      description={t("common.waitAndRetry")}
      variant="panel"
      onRetry={resetErrorBoundary}
    />
  );
}

/** 板を閉じている間、キャンバスの右上に出す、板を開くボタン。 */
function AddCardOpener({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <LabeledTooltip
      label={t("cardSearch.addCard")}
      render={
        <button type="button" className={cn(SCREEN_OPENER, "right-4")} onClick={onClick}>
          <PlayingCardsIcon aria-hidden className="size-4.5" />
        </button>
      }
    />
  );
}

/** 名前のほかの条件の欄を開閉する。付けている条件の数を添える。 */
function FilterButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={open}
      aria-label={t("cardSearch.filterLabel")}
      className={cn(
        "relative text-foreground",
        // 開いている間の見た目は、トレイで持っている道具と同じ
        open
          ? "bg-neutral-900! text-white! hover:bg-neutral-900"
          : "hover:bg-black/6 aria-expanded:bg-transparent",
      )}
      onClick={onClick}
    >
      <SlidersHorizontalIcon />
      {t("cardSearch.filter")}
      {/* 数が出るとボタンの幅が変わって検索欄がずれるので、流れに入れずに右上の角へ重ねる */}
      <SearchFilterCount
        render={
          <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-[0.625rem] tabular-nums ring-2 ring-background" />
        }
      />
    </Button>
  );
}

/** Autocomplete の検索欄の値を、CardSearch の名前の条件とつなぐ。結果は開いたまま、その場に並べる。 */
function SearchAutocomplete({ children }: { children: ReactNode }) {
  const { filter, change } = useCardSearchFilter();
  return (
    <Autocomplete.Root
      inline
      open
      grid
      // 絞り込みは backend が行うので、Base UI では絞り込まない
      mode="none"
      // 最後の行で ↓ を押しても先頭へ戻さない。戻ると、読み足した続きの行へ進めない
      loopFocus={false}
      value={filter.name ?? ""}
      onValueChange={(name, details) => {
        // カードを選ぶと、Autocomplete は検索欄をそのカードの名前に書き換えようとする。探した言葉を残すため取り合わない
        if (details.reason !== "item-press") change({ name });
      }}
    >
      {children}
    </Autocomplete.Root>
  );
}

/**
 * 結果を columns 枚ずつの行に分けて並べる。矢印キーの上下で移る先は、この行から決まる。読み込み中は止まる。
 */
function Tiles({ columns, ...tile }: { columns: number } & TileProps) {
  const { loading } = useCardSearch();
  const { items } = useCardSearchResult();
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, (row + 1) * columns),
  );
  return (
    <Autocomplete.List
      data-loading={loading || undefined}
      className="-mx-1 flex flex-col gap-2 text-foreground data-loading:opacity-60"
    >
      {rows.map((row) => (
        <Autocomplete.Row key={row[0]!.id} className="grid gap-1" style={columnsStyle(columns)}>
          {row.map((card) => (
            <Tile key={card.id} card={card} {...tile} />
          ))}
        </Autocomplete.Row>
      ))}
    </Autocomplete.List>
  );
}

/** 結果を読み終えるまで、Tiles と同じ大きさと並びで、枚数とタイルの代わりに出す。 */
function TilesSkeleton({ columns }: { columns: number }) {
  return (
    <LoadingRegion className="flex flex-col gap-2">
      <Skeleton className="h-4 w-16" />
      <div className="-mx-1 grid gap-x-1 gap-y-2" style={columnsStyle(columns)}>
        {Array.from({ length: 3 * columns }, (_, i) => (
          <div key={i} className="flex flex-col gap-1 p-1">
            <Skeleton className="aspect-5/7 w-full rounded-lg" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

/**
 * カード 1 枚のタイル。部品に分け、続きを読み足したときに、読み終えたタイルを React Compiler が描き直さないようにする。
 * 載せたまま少し待つと、大きな画像をパネルの左（入らなければ右）に出す。小さいと文が読めないため。
 * カードをドラッグしている間は出さない。キャンバスに置く位置を隠すため。
 */
function Tile({
  card,
  carrying,
  onCarryStart,
  panel,
}: { card: CardSearchResult["items"][number] } & TileProps) {
  const trigger = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  // 大きな画像は、横はパネルの全体の外に、縦はこのタイルにそろえる。タイルの横に出すと、ほかの列と条件の板を覆うため
  const anchor = {
    getBoundingClientRect: () => {
      const tile = trigger.current!.getBoundingClientRect();
      const { left, width } = panel.current!.getBoundingClientRect();
      return new DOMRect(left, tile.top, width, tile.height);
    },
  };
  return (
    <CardSearchItem
      card={card}
      render={<Autocomplete.Item value={card} />}
      // 矢印キーで選ぶと、Base UI は scrollIntoView({ block: "nearest" }) でタイルがぎりぎり見えるまでしか
      // スクロールしない。下に scroll-margin を取り、最後の行を選んだときに下の読み足しの目印まで見せる
      className="group/tile flex min-w-0 scroll-mt-3 scroll-mb-16 cursor-pointer rounded-lg p-1 outline-none"
      onPointerDown={(event) => onCarryStart(card.id, event)}
    >
      {/* マウスのボタンか Enter を押している間は中身を縮め、離すと戻す */}
      <div className="flex w-full flex-col items-center gap-1 transition-transform duration-100 ease-out group-active/tile:scale-95 in-data-enter-held:group-data-highlighted/tile:scale-95 motion-reduce:transition-none">
        <HoverCard open={preview && !carrying} onOpenChange={setPreview}>
          <HoverCardTrigger
            delay={300}
            // 隣のタイルへ移ったとき、前の画像を残さずすぐ替える
            closeDelay={0}
            render={<div ref={trigger} className="w-full" />}
          >
            <CardImage
              cardId={card.id}
              // 選んでいるカードは、キャンバスで選んだものと同じ青の縁と、白いすき間で囲む
              className="aspect-5/7 w-full rounded-lg shadow-sm ring-1 ring-foreground/10 ring-offset-background group-data-highlighted/tile:ring-2 group-data-highlighted/tile:ring-selection group-data-highlighted/tile:ring-offset-2"
            />
          </HoverCardTrigger>
          <HoverCardContent
            anchor={anchor}
            side="left"
            align="start"
            sideOffset={16}
            // 大きな画像だけを出す。押せるものはないので、ポインターを通してキャンバスの操作を妨げない
            className="pointer-events-none w-90 bg-transparent p-0 shadow-none ring-0"
          >
            <CardImage cardId={card.id} className="aspect-5/7 w-full rounded-xl shadow-xl" />
          </HoverCardContent>
        </HoverCard>
        {/* 太さは変えない。字の幅が変わり、文字が揺れるため */}
        <span className="line-clamp-1 w-full text-xs text-muted-foreground group-data-highlighted/tile:text-foreground">
          {card.front.characteristics.name}
        </span>
      </div>
    </CardSearchItem>
  );
}

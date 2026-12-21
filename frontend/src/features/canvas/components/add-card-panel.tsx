import { Autocomplete } from "@base-ui/react/autocomplete";
import { SearchIcon, SearchXIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { type ReactNode, type RefObject, Suspense, useEffect, useRef, useState } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { Loading, LoadingRegion } from "@/components/loading";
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
import { useSidePanelElement } from "@/components/use-side-panel-element";
import {
  AddCardFilterFields,
  AddCardFilterFieldsSkeleton,
} from "@/features/canvas/components/add-card-filter";
import { CarriedCardCursor } from "@/features/canvas/components/carried-card-cursor";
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

type CarryProps = {
  /** カードをドラッグしているか。 */
  carrying: boolean;
  onCarryStart: ReturnType<typeof useCarryCard>["start"];
};

/**
 * タイル 1 枚の幅とタイルの間（px）。Tile の w-45 と、行の gap-3 にそろえる。TilesSkeleton も同じ大きさで描く。
 * カードはパネルの幅によらずこの大きさで描き、並べる列の数をパネルの幅で変える。カードの大きさが変わると見比べにくいため。
 */
const TILE_WIDTH = 180;
const TILE_GAP = 12;

/** 幅 width に並べられるタイルの数。1 列より減らさない。 */
const columnsIn = (width: number) =>
  Math.max(1, Math.floor((width + TILE_GAP) / (TILE_WIDTH + TILE_GAP)));

/**
 * 要素の幅に並べられるタイルの数。パネルの幅を変えると数え直す。
 * 行は JavaScript で組む（矢印キーの上下で移る先が行から決まる）ので、CSS の auto-fill では数えられない。
 */
function useColumns(element: RefObject<HTMLElement | null>) {
  const [columns, setColumns] = useState(1);
  useEffect(() => {
    if (element.current === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setColumns(columnsIn(entry.contentRect.width));
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [element]);
  return columns;
}

/**
 * 右のパネルの「カードを追加」の中身。上に検索欄、下に結果を並べ、結果だけをスクロールする。
 * 矢印キーでカードを選び、Enter かクリックで、開いているキャンバスの見えている範囲の中央に置く。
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
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results);
  const retryCatalog = useRetryCatalog();
  const [filterOpen, setFilterOpen] = useState(false);
  // 条件を外すボタン（チップの ×・すべて解除）は、押すと消えるか押せなくなり、フォーカスが body に落ちる。
  // そのまま打った Backspace で、キャンバスで選んでいるカードが消えないよう、検索欄に移す
  const keepFocusInPanel = () => input.current?.focus({ preventScroll: true });
  return (
    <CardSearch limit={24} mode="infinite" onSelect={placeCard}>
      <SearchAutocomplete>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 flex-col gap-2 border-b border-sidebar-border p-3">
            <div className="flex gap-2">
              <InputGroup className="min-w-0 flex-1">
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
                </InputGroupAddon>
              </InputGroup>
              <FilterButton open={filterOpen} onClick={() => setFilterOpen(!filterOpen)} />
            </div>
            {filterOpen ? null : (
              <SearchFilterChips className="flex flex-wrap gap-1" onClick={keepFocusInPanel}>
                {(chip) => (
                  <Badge
                    key={chip.field}
                    variant="secondary"
                    className="h-6 max-w-full gap-0.5 pr-0.5"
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
          {filterOpen && (
            // 条件の欄はここだけをスクロールし、下の結果に少なくとも半分の高さを残す
            <div
              className="flex max-h-1/2 shrink-0 flex-col border-b border-sidebar-border"
              // 見出し・余白・スクロールバーはフォーカスを取らないので、押した後もフォーカスが欄の外にあれば検索欄に移す。
              // ブラウザがフォーカスを移すのは pointerdown の後なので待つ。スクロールバーは親へ伝えないので捕捉で受ける
              onPointerDownCapture={(event) => {
                const area = event.currentTarget;
                setTimeout(() => {
                  if (!area.contains(document.activeElement)) keepFocusInPanel();
                });
              }}
            >
              {/*
                スクロールしても押せるよう、スクロールする範囲の外に置く。
                条件の有無で出し入れすると下の欄がずれるので、条件がなくても押せない形で出しておく
              */}
              <SearchFilterClear
                render={<Button variant="ghost" size="xs" className="mx-3 mt-2 self-end" />}
                onClick={keepFocusInPanel}
              >
                {t("cardSearch.clearAll")}
              </SearchFilterClear>
              <ScrollArea className="min-h-0">
                <div className="p-3 pt-2">
                  <ErrorBoundary onReset={retryCatalog} FallbackComponent={FilterOptionsError}>
                    <Suspense fallback={<AddCardFilterFieldsSkeleton />}>
                      <AddCardFilterFields />
                    </Suspense>
                  </ErrorBoundary>
                </div>
              </ScrollArea>
            </div>
          )}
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
              // タイルとスクロールバーはフォーカスを取らないので、キャンバスを押した後に押すと、フォーカスがキャンバスに残る。
              // そのまま打った Backspace で、キャンバスで選んでいるカードが消えないよう、検索欄に移す
              input.current?.focus({ preventScroll: true });
            }}
            // タイルの間を押すと、ブラウザが mousedown でフォーカスを一覧（tabindex="-1"）へ移し、検索欄から外れるので止める
            onMouseDown={(event) => event.preventDefault()}
            className="min-h-0 flex-1 motion-safe:data-smooth-scroll:**:data-[slot=scroll-area-viewport]:scroll-smooth"
          >
            <ScrollArea className="h-full">
              <div ref={results} className="flex flex-col gap-3 p-3 text-sm text-muted-foreground">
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
        </div>
      </SearchAutocomplete>
      {carry.carrying !== null && <CarriedCardCursor carrying={carry.carrying} />}
    </CardSearch>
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

/** 名前のほかの条件の欄を開閉する。付けている条件の数を添える。 */
function FilterButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant={open ? "secondary" : "outline"}
      aria-expanded={open}
      aria-label={t("cardSearch.filterLabel")}
      className="relative"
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
function Tiles({ columns, ...carry }: { columns: number } & CarryProps) {
  const { loading } = useCardSearch();
  const { items } = useCardSearchResult();
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, (row + 1) * columns),
  );
  return (
    <Autocomplete.List
      data-loading={loading || undefined}
      // 並びの塊をパネルの中央に寄せ、行の中は左に詰める。行ごとに中央へ寄せると、枚数の少ない最後の行だけ列がずれるため
      className="flex flex-col gap-3 self-center text-foreground data-loading:opacity-60"
    >
      {rows.map((row) => (
        <Autocomplete.Row key={row[0]!.id} className="flex gap-3">
          {row.map((card) => (
            <Tile key={card.id} card={card} {...carry} />
          ))}
        </Autocomplete.Row>
      ))}
    </Autocomplete.List>
  );
}

/** 結果を読み終えるまで、Tiles と同じ大きさと並びで、枚数とタイルの代わりに出す。 */
function TilesSkeleton({ columns }: { columns: number }) {
  return (
    <LoadingRegion className="flex flex-col gap-3">
      <Skeleton className="h-4 w-16" />
      <div className="flex flex-col gap-3 self-center">
        {Array.from({ length: 2 }, (_, row) => (
          <div key={row} className="flex gap-3">
            {Array.from({ length: columns }, (_cell, column) => (
              <div key={column} className="flex w-45 flex-col items-center gap-1 p-1">
                <Skeleton className="aspect-5/7 w-full rounded-lg" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

/**
 * カード 1 枚のタイル。部品に分け、続きを読み足したときに、読み終えたタイルを React Compiler が描き直さないようにする。
 * 載せたまま少し待つと、大きな画像を右のパネルの左（キャンバスの上）に出す。小さいと文が読めないため。
 * カードをドラッグしている間は出さない。キャンバスに置く位置を隠すため。
 */
function Tile({
  card,
  carrying,
  onCarryStart,
}: { card: CardSearchResult["items"][number] } & CarryProps) {
  const trigger = useRef<HTMLDivElement>(null);
  const panel = useSidePanelElement();
  const [preview, setPreview] = useState(false);
  // 大きな画像は、横はパネル（タブの帯を含む枠）の左端に、縦はこのタイルにそろえる。
  // タイルの横に出すと、同じパネルのほかの列とタブの帯を覆うため
  const anchor = {
    getBoundingClientRect: () => {
      const tile = trigger.current!.getBoundingClientRect();
      return new DOMRect(panel.current!.getBoundingClientRect().left, tile.top, 0, tile.height);
    },
  };
  return (
    <CardSearchItem
      card={card}
      render={<Autocomplete.Item value={card} />}
      // 矢印キーで選ぶと、Base UI は scrollIntoView({ block: "nearest" }) でタイルがぎりぎり見えるまでしか
      // スクロールしない。下に scroll-margin を取り、最後の行を選んだときに下の読み足しの目印まで見せる
      className="group/tile flex w-45 shrink-0 scroll-mt-3 scroll-mb-16 cursor-pointer rounded-lg p-1 outline-none"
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
              // 選んでいるカードは、primary の縁と白いすき間で囲む
              className="aspect-5/7 w-full rounded-lg shadow-sm ring-1 ring-foreground/10 ring-offset-background group-data-highlighted/tile:ring-2 group-data-highlighted/tile:ring-primary group-data-highlighted/tile:ring-offset-2"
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
        <span className="line-clamp-1 text-center text-xs text-muted-foreground group-data-highlighted/tile:text-foreground">
          {card.front.characteristics.name}
        </span>
      </div>
    </CardSearchItem>
  );
}

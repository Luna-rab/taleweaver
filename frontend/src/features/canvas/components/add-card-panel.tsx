import { Autocomplete } from "@base-ui/react/autocomplete";
import { cn } from "cn";
import {
  ChevronDownIcon,
  Grid2x2Icon,
  Grid3x3Icon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, type RefObject, Suspense, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import { Loading, LoadingRegion } from "@/components/loading";
import { SCREEN_OPENER, SCREEN_POPUP } from "@/components/screen-control";
import { LoadError, StatusMessage } from "@/components/status-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { CardPrint } from "@/domain/value-objects/card-print";
import {
  TILE_NAME_TEXT,
  TILE_SIZES,
  tileColumns,
  tileGridStyle,
  type TileSize,
} from "@/features/canvas/appearance/card-tile";
import { DEFAULT_MIN_SIZE } from "@/features/canvas/appearance/panel-box";
import { AddCardFilterPanel } from "@/features/canvas/components/add-card-filter-panel";
import { CarriedCardCursor } from "@/features/canvas/components/carried-card-cursor";
import { FloatingPanel } from "@/features/canvas/components/floating-panel";
import { usePlaceCard } from "@/features/canvas/use-card-placement";
import { useCarryCard } from "@/features/canvas/use-carry-card";
import { useSavedCardSort, useSavedPanelOpen, useSavedTileSize } from "@/features/canvas/use-panel";
import { CardImage } from "@/features/catalog/components/card-image";
import { CardSearch } from "@/features/catalog/components/card-search";
import { CardSearchEmpty, CardSearchItem } from "@/features/catalog/components/card-search-list";
import { CardSearchMore } from "@/features/catalog/components/card-search-more";
import { CardSearchTotal } from "@/features/catalog/components/card-search-total";
import { SearchFilterChips } from "@/features/catalog/components/search-filter/chips";
import { SearchFilterCount } from "@/features/catalog/components/search-filter/clear";
import { useRetryCatalog } from "@/features/catalog/use-card";
import {
  useCardSearch,
  useCardSearchFilter,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";
import { CARD_SORTS, type CardSort, PHRASE_LENGTH } from "@/infrastructure/http/card-filter";
import type { Card } from "@/infrastructure/http/catalog";
import { useMeasured } from "@/lib/use-measured";

type TileProps = {
  /** 載せたまま待ったとき、大きな画像を出すか。 */
  previewable: boolean;
  onCarryStart: ReturnType<typeof useCarryCard>["start"];
  /** タイルを並べているパネル。大きな画像をこの外に出す。 */
  panel: RefObject<HTMLDivElement | null>;
};

/** タイルの並べ方。 */
type GridProps = { columns: number; size: TileSize };

const PANEL_ID = "add-card";
const FILTER_PANEL_ID = "card-filter";
const PANEL_BOX = { right: 16, top: 16, width: 336, height: null };
/** 最小の幅は最初の幅と同じ。大・中・小のタイル（card-tile.ts）が 1・2・3 列でちょうど並ぶ。 */
const PANEL_MIN_SIZE = { ...DEFAULT_MIN_SIZE, width: PANEL_BOX.width };
/** 絞り込みのパネルは、このパネルの左隣に 8px 空けて並べる。 */
const FILTER_BOX = { ...PANEL_BOX, right: PANEL_BOX.right + PANEL_BOX.width + 8 };

/** パネルのカードは、既定のエディションで見せて置く。 */
const defaultPrint = (card: Card): CardPrint => ({
  cardId: card.id,
  editionId: card.defaultEditionId,
});

/** 結果を囲む要素の幅のうち、タイルを並べない左右の余白（p-3 から、タイルの列の -mx-1 を引いた分）。 */
const RESULTS_INSET = 16;

/**
 * 結果を囲む要素の幅に並べるタイルの列の数。パネルの幅かタイルの大きさを変えると数え直す。
 * 行は JavaScript で組む（矢印キーの上下で移る先が行から決まる）ので、CSS の auto-fill では数えられない。
 */
function useColumns(results: RefObject<HTMLElement | null>, tileSize: TileSize) {
  return useMeasured(
    results,
    ({ clientWidth }) => tileColumns(clientWidth - RESULTS_INSET, tileSize),
    2,
  );
}

/**
 * カードを探してキャンバスに足すパネル。条件は別のパネル（AddCardFilterPanel）で選び、結果を見ながら選べるようにする。
 *
 * 矢印キーでカードを選び、Enter かクリックで、キャンバスのパネルに隠れていない範囲の中央に置く。
 * キャンバスへドラッグすれば、離した位置に置く。ドラッグしている間は、キャンバスの上と同じ大きさのカードを
 * カーソルに付けて描く。
 * キャンバスを開いていない（読み込み中・読めなかった）ときは、選んでも何もしない。検索欄と結果は消さない。
 * キャンバスを替えるたびに一瞬置けなくなるので、消すと打った言葉が消え、注意書きを出すとちらつくため。
 * 読めなかったことは、キャンバスの側がエラーの表示で知らせる。
 *
 * 閉じると中身を消す。打った言葉・条件・読み足した枚数は CardSearch が持つので、開き直すと元に戻る。
 * スクロールの位置は残らず、先頭からになる。
 */
export function AddCardPanel() {
  const placeCard = usePlaceCard();
  const input = useRef<HTMLInputElement>(null);
  const [sort, setSort] = useSavedCardSort();
  const [open, setOpen] = useSavedPanelOpen(PANEL_ID, true);
  const [filterOpen, setFilterOpen] = useSavedPanelOpen(FILTER_PANEL_ID, false);
  const focusInput = () => input.current!.focus({ preventScroll: true });
  return (
    <CardSearch
      limit={24}
      mode="infinite"
      sort={sort}
      onSelect={(card) => placeCard(defaultPrint(card))}
    >
      {!open && (
        <AddCardOpener
          onClick={() => {
            // 検索欄はパネルを開くまでないので、先にパネルを描いてから移す
            flushSync(() => setOpen(true));
            focusInput();
          }}
        />
      )}
      {open && (
        <SearchPanel
          input={input}
          focusInput={focusInput}
          sort={sort}
          onSortChange={setSort}
          filterOpen={filterOpen}
          onFilterOpenChange={setFilterOpen}
          onClose={() => setOpen(false)}
        />
      )}
      {/* 「カードを追加」を閉じている間は一緒に消し、開き直すと戻す */}
      {open && filterOpen && (
        <AddCardFilterPanel
          id={FILTER_PANEL_ID}
          defaultBox={FILTER_BOX}
          onClose={() => {
            setFilterOpen(false);
            focusInput();
          }}
        />
      )}
    </CardSearch>
  );
}

/** 検索欄と結果のパネル。CardSearch の中に、開いている間だけ置く。 */
function SearchPanel({
  input,
  focusInput,
  sort,
  onSortChange,
  filterOpen,
  onFilterOpenChange,
  onClose,
}: {
  input: RefObject<HTMLInputElement | null>;
  focusInput: () => void;
  sort: CardSort;
  onSortChange: (sort: CardSort) => void;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const carry = useCarryCard();
  // 矢印キーで選んだときのスクロールをなめらかにするか。キーを 1 回押すと true、長押しで繰り返すと false、
  // 結果をポインターで押すと false
  const [smoothScroll, setSmoothScroll] = useState(false);
  // 検索欄で Enter を押している間は true。選んでいるタイルを押し込んだ形にする
  const [enterHeld, setEnterHeld] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [tileSize, setTileSize] = useSavedTileSize();
  const columns = useColumns(results, tileSize);
  const retryCatalog = useRetryCatalog();
  return (
    <>
      <SearchAutocomplete>
        <FloatingPanel
          id={PANEL_ID}
          label={t("cardSearch.addCard")}
          role="search"
          defaultBox={PANEL_BOX}
          minSize={PANEL_MIN_SIZE}
          panel={panel}
          closeLabel={t("cardSearch.close")}
          onClose={onClose}
        >
          <div className="flex shrink-0 flex-col gap-2 p-3 pb-2">
            <InputGroup className="h-9">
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
                <FilterButton open={filterOpen} onClick={() => onFilterOpenChange(!filterOpen)} />
              </InputGroupAddon>
            </InputGroup>
            {!filterOpen && (
              <SearchFilterChips
                className="flex flex-wrap gap-1"
                // × を押すとチップが消え、フォーカスが body に落ちる。そのまま打った Backspace で、
                // キャンバスで選んでいるカードが消えないよう、検索欄に移す
                onClick={focusInput}
              >
                {(chip) => (
                  <Badge
                    key={chip.field}
                    variant="secondary"
                    className="h-6 max-w-full gap-0.5 rounded-lg bg-muted pr-0.5"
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
          <div
            data-enter-held={enterHeld || undefined}
            ref={results}
            className="flex min-h-0 flex-1 flex-col text-sm text-muted-foreground"
          >
            {/* 読めなかったときに、検索欄とキャンバスまでエラーの表示に替えないよう、ここで受ける */}
            <ErrorBoundary
              onReset={() => {
                retryCatalog();
                // 押したボタンが消え、フォーカスが body に落ちるため
                focusInput();
              }}
              FallbackComponent={CardSearchError}
            >
              <div className="flex shrink-0 items-center border-b border-black/10 px-3 pb-2">
                <Suspense fallback={<Skeleton className="h-4 w-16" />}>
                  <CardSearchTotal className="text-xs" />
                </Suspense>
                <SortMenu sort={sort} onChange={onSortChange} input={input} />
                <TileSizeToggle
                  size={tileSize}
                  onChange={(size) => {
                    setTileSize(size);
                    // 続けて矢印キーでカードを選べるようにする
                    focusInput();
                  }}
                />
              </div>
              <ScrollArea
                // 矢印キーで選んだときのスクロールは、Base UI が behavior を指定せずに scrollIntoView を呼ぶので、
                // スクロールする要素の scroll-behavior: smooth でなめらかになる。
                // smooth にするのはキーで動かしている間だけにする。scroll-behavior は scrollTop への代入にもかかり、
                // Base UI のスクロールバーはドラッグ中に scrollTop へ代入し続けるので、つまみがポインターに追いつかなくなる。
                // 長押しの間も smooth を切る。キーが繰り返されるたびに動きが始め直しになり、選んでいるタイルに
                // スクロールが追いつかず、タイルが見えている範囲の外にはみ出すため。
                // shadcn の ScrollArea はスクロールする要素に className を渡せないので、直接の子に当てる（*:）。
                // 子孫すべてに当てる **: にすると、切り替えるたびに全部のタイルのスタイルを計算し直し、枚数が多いと止まる
                data-smooth-scroll={smoothScroll || undefined}
                // スクロールバーは押したイベントを親へ伝えないので、捕捉のうちに受ける
                onPointerDownCapture={() => {
                  setSmoothScroll(false);
                  // タイルとスクロールバーはフォーカスを取らないので、キャンバスを押した後に押すと、フォーカスがキャンバスに残る
                  focusInput();
                }}
                // タイルの間を押すと、ブラウザが mousedown でフォーカスを一覧（tabindex="-1"）へ移し、検索欄から外れるので止める
                onMouseDown={(event) => event.preventDefault()}
                className="min-h-0 flex-1 motion-safe:data-smooth-scroll:*:data-[slot=scroll-area-viewport]:scroll-smooth"
              >
                <div className="flex flex-col gap-2 p-3 pt-2">
                  <Suspense fallback={<TilesSkeleton columns={columns} size={tileSize} />}>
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
                      size={tileSize}
                      // 「大」のタイルは、大きな画像がなくても文が読める。
                      // カードをドラッグしている間に出すと、キャンバスに置く位置を隠す
                      previewable={tileSize !== "large" && carry.carrying === null}
                      onCarryStart={carry.start}
                      panel={panel}
                    />
                    {/* 目印は続きがある間ずっと置くので、読み込み中の表示は読み足している間だけ見せる */}
                    <CardSearchMore className="py-2 text-center not-data-loading:invisible">
                      <Loading />
                    </CardSearchMore>
                  </Suspense>
                </div>
              </ScrollArea>
            </ErrorBoundary>
          </div>
        </FloatingPanel>
      </SearchAutocomplete>
      {carry.carrying !== null && <CarriedCardCursor carrying={carry.carrying} />}
    </>
  );
}

function CardSearchError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <div className="p-3">
      <LoadError
        title={t("cardSearch.loadError")}
        description={t("common.waitAndRetry")}
        variant="panel"
        onRetry={resetErrorBoundary}
      />
    </div>
  );
}

/** パネルを閉じている間、キャンバスの右下に出す、パネルを開くボタン。 */
function AddCardOpener({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <LabeledTooltip
      label={t("cardSearch.addCard")}
      render={
        <button
          type="button"
          className={cn(
            SCREEN_OPENER,
            // ボードでいちばん使う操作なので、ほかの道具の白と分けて目立たせる。黒は、トレイで持っている道具と同じ
            "right-4 bottom-4 size-14 border-transparent bg-neutral-900 text-white hover:bg-neutral-700 hover:text-white",
          )}
          onClick={onClick}
        >
          <PlusIcon aria-hidden className="size-7" />
        </button>
      }
    />
  );
}

/** 名前のほかの条件の欄を開閉する。付けている条件の数を添える。 */
function FilterButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <LabeledTooltip
      label={t("cardSearch.filterLabel")}
      render={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-expanded={open}
          className={cn(
            "relative text-foreground",
            // 開いている間の見た目は、トレイで持っている道具と同じ
            open ? "bg-neutral-900! text-white!" : "hover:bg-black/6",
          )}
          onClick={onClick}
        >
          <SlidersHorizontalIcon />
          {/* 数が出るとボタンの幅が変わって検索欄がずれるので、流れに入れずに右上の角へ重ねる */}
          <SearchFilterCount
            render={
              <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-[0.625rem] tabular-nums ring-2 ring-background" />
            }
          />
        </Button>
      }
    />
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
 * 条件か並べ方を変えて別の結果に替わったら、スクロールを先頭に戻す。
 */
function Tiles({ columns, size, ...tile }: GridProps & TileProps) {
  const { loading, query } = useCardSearch();
  const { items } = useCardSearchResult();
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, (row + 1) * columns),
  );
  const gridStyle = tileGridStyle(columns, size);
  return (
    <>
      {/* 続きを読み足しても問い合わせは変わらないので、そのときは先頭に戻さない */}
      <ScrollToTop key={JSON.stringify(query)} />
      <Autocomplete.List
        data-loading={loading || undefined}
        className="-mx-1 flex flex-col gap-2 text-foreground data-loading:opacity-60"
      >
        {rows.map((row) => (
          <Autocomplete.Row key={row[0]!.id} className="grid gap-1" style={gridStyle}>
            {row.map((card) => (
              <Tile key={card.id} card={card} size={size} {...tile} />
            ))}
          </Autocomplete.Row>
        ))}
      </Autocomplete.List>
    </>
  );
}

/** 置いたときに、囲んでいる ScrollArea を先頭に戻す。key を変えて置き直すと、もう一度戻す。 */
function ScrollToTop() {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    // instant にしないと、キーで動かした後は scroll-smooth が効き、替わった後のカードがゆっくり流れる
    mark
      .current!.closest("[data-slot=scroll-area-viewport]")!
      .scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return <span ref={mark} hidden />;
}

/**
 * 結果を読み終えるまで、Tiles と同じ並びで、タイルの代わりに出す。
 * 名前が何行になるかは読むまで分からないので、高さは合わせない。
 */
function TilesSkeleton({ columns, size }: GridProps) {
  return (
    <LoadingRegion>
      <div className="-mx-1 grid gap-x-1 gap-y-2" style={tileGridStyle(columns, size)}>
        {Array.from({ length: 3 * columns }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1 p-1">
            <Skeleton className="aspect-5/7 w-full rounded-lg" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

/**
 * カードの並べ方を選ぶ。名前で探している間は backend が似ている順に並べるので、選べなくして「一致順」と出す。
 * 名前を消すと、選んでいた並べ方に戻る。
 */
function SortMenu({
  sort,
  onChange,
  input,
}: {
  sort: CardSort;
  onChange: (sort: CardSort) => void;
  /** 閉じたときにフォーカスを移す検索欄。続けて矢印キーでカードを選べるようにする。 */
  input: RefObject<HTMLInputElement | null>;
}) {
  const { t } = useTranslation();
  const { sortedByMatch } = useCardSearchFilter();
  const label = sortedByMatch ? t("cardSearch.sortByMatch") : t(`cardSearch.sorts.${sort}`);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={sortedByMatch}
        aria-label={t("cardSearch.sort", { sort: label })}
        render={<Button variant="ghost" size="sm" className="mr-1 ml-auto text-xs" />}
      >
        {label}
        {!sortedByMatch && <ChevronDownIcon />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        finalFocus={input}
        className={cn(SCREEN_POPUP, "w-auto p-1")}
      >
        <DropdownMenuRadioGroup value={sort} onValueChange={onChange}>
          {CARD_SORTS.map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {t(`cardSearch.sorts.${value}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const TILE_SIZE_ICONS = { large: SquareIcon, medium: Grid2x2Icon, small: Grid3x3Icon } as const;

/** カードの大きさを選ぶ。必ずどれか 1 つを選んだ状態にする。 */
function TileSizeToggle({
  size,
  onChange,
}: {
  size: TileSize;
  onChange: (size: TileSize) => void;
}) {
  const { t } = useTranslation();
  return (
    <ToggleGroup
      aria-label={t("cardSearch.tileSize")}
      value={[size]}
      onValueChange={(values) => {
        // 選んでいるものをもう一度押すと空で届くので、何もしない
        const next = TILE_SIZES.find((value) => values.includes(value));
        if (next !== undefined) onChange(next);
      }}
      size="sm"
      spacing={0.5}
    >
      {TILE_SIZES.map((value) => {
        const Icon = TILE_SIZE_ICONS[value];
        return (
          <LabeledTooltip
            key={value}
            label={t(`cardSearch.tileSizes.${value}`)}
            render={
              <ToggleGroupItem value={value} className="px-0 aria-pressed:text-foreground">
                <Icon className="size-4" />
              </ToggleGroupItem>
            }
          />
        );
      })}
    </ToggleGroup>
  );
}

/**
 * カード 1 枚のタイル。部品に分け、続きを読み足したときに、読み終えたタイルを React Compiler が描き直さないようにする。
 * previewable なら、載せたまま少し待つと、大きな画像をパネルの左（入らなければ右）に出す。小さいと文が読めないため。
 */
function Tile({
  card,
  size,
  previewable,
  onCarryStart,
  panel,
}: { card: Card; size: TileSize } & TileProps) {
  const trigger = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  const print = defaultPrint(card);
  // 大きな画像は、横はパネルの外に、縦はこのタイルにそろえる。タイルの横に出すと、ほかの列を覆うため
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
      onPointerDown={(event) => onCarryStart(print, event)}
    >
      {/* マウスのボタンか Enter を押している間は中身を縮め、離すと戻す */}
      <div className="flex w-full flex-col items-center gap-1 transition-transform duration-100 ease-out group-active/tile:scale-95 in-data-enter-held:group-data-highlighted/tile:scale-95 motion-reduce:transition-none">
        <HoverCard open={preview && previewable} onOpenChange={setPreview}>
          <HoverCardTrigger
            delay={300}
            // 隣のタイルへ移ったとき、前の画像を残さずすぐ替える
            closeDelay={0}
            render={<div ref={trigger} className="w-full" />}
          >
            <CardImage
              {...print}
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
            <CardImage {...print} className="aspect-5/7 w-full rounded-xl shadow-xl" />
          </HoverCardContent>
        </HoverCard>
        {/* 太さは変えない。字の幅が変わり、文字が揺れるため */}
        <span
          className={cn(
            "w-full text-center leading-tight text-balance wrap-break-word text-muted-foreground group-data-highlighted/tile:text-foreground",
            TILE_NAME_TEXT[size],
          )}
        >
          {/*
            「Protocol/AWAKEN」のように空白のない名前は、単語の途中ではなく / の後ろで折り返す。
            U+200B は幅のない空白で、折り返せる位置になる
          */}
          {card.front.characteristics.name.replaceAll("/", "/\u200B")}
        </span>
      </div>
    </CardSearchItem>
  );
}

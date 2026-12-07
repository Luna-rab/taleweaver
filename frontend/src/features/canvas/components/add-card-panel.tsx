import { Autocomplete } from "@base-ui/react/autocomplete";
import { SearchIcon } from "lucide-react";
import { type ReactNode, type RefObject, Suspense, useEffect, useRef, useState } from "react";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { CardId } from "@/domain/value-objects/card-id";
import { usePlaceCard } from "@/features/canvas/use-card-placement";
import { CardImage } from "@/features/catalog/components/card-image";
import {
  CardSearch,
  CardSearchEmpty,
  CardSearchItem,
  CardSearchMore,
} from "@/features/catalog/components/card-search";
import {
  type CardSearchResult,
  useCardSearch,
  useCardSearchInput,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";

/**
 * タイル 1 枚の幅とタイルの間（px）。Tile の w-45 と、行の gap-3 にそろえる。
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
 * キャンバスを開いていない（読み込み中・読めなかった）ときは、選んでも何もしない。検索欄と結果は消さない。
 * キャンバスを替えるたびに一瞬置けなくなるので、消すと打った言葉が消え、注意書きを出すとちらつくため。
 * 読めなかったことは、キャンバスの側がエラーの表示で知らせる。
 */
export function AddCardPanel() {
  const placeCard = usePlaceCard();
  return <CardAdder onSelect={(id) => placeCard?.(id)} />;
}

function CardAdder({ onSelect }: { onSelect: (id: CardId) => void }) {
  // 矢印キーで選んだときのスクロールをなめらかにするか。キーを 1 回押すと true、長押しで繰り返すと false、
  // 結果をポインターで押すと false
  const [smoothScroll, setSmoothScroll] = useState(false);
  // 検索欄で Enter を押している間は true。選んでいるタイルを押し込んだ形にする
  const [enterHeld, setEnterHeld] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results);
  return (
    <CardSearch limit={24} mode="infinite" onSelect={onSelect}>
      <SearchAutocomplete>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="relative shrink-0 border-b border-sidebar-border p-3">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Autocomplete.Input
              ref={input}
              render={<Input className="pl-8" />}
              aria-label="カードの名前"
              placeholder="カードの名前"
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
              // タイルとスクロールバーはフォーカスを取らないので、キャンバスを押した後に押すと、フォーカスがキャンバスに残る。
              // そのまま打った Backspace で、キャンバスで選んでいるカードが消えないよう、検索欄に移す
              input.current?.focus({ preventScroll: true });
            }}
            className="min-h-0 flex-1 motion-safe:data-smooth-scroll:**:data-[slot=scroll-area-viewport]:scroll-smooth"
          >
            <ScrollArea className="h-full">
              <div ref={results} className="flex flex-col gap-3 p-3 text-sm text-muted-foreground">
                <Suspense fallback={<p>読み込み中…</p>}>
                  <CardSearchEmpty>
                    <p>見つからない。</p>
                  </CardSearchEmpty>
                  <Tiles columns={columns} />
                  <CardSearchMore className="py-2 text-center">読み込み中…</CardSearchMore>
                </Suspense>
              </div>
            </ScrollArea>
          </div>
        </div>
      </SearchAutocomplete>
    </CardSearch>
  );
}

/** Autocomplete の検索欄の値を、CardSearch の検索欄の値とつなぐ。結果は開いたまま、その場に並べる。 */
function SearchAutocomplete({ children }: { children: ReactNode }) {
  const { input, setInput } = useCardSearchInput();
  return (
    <Autocomplete.Root
      inline
      open
      grid
      // 絞り込みは backend が行うので、Base UI では絞り込まない
      mode="none"
      // 最後の行で ↓ を押しても先頭へ戻さない。戻ると、読み足した続きの行へ進めない
      loopFocus={false}
      value={input}
      onValueChange={(value, details) => {
        // カードを選ぶと、Autocomplete は検索欄をそのカードの名前に書き換えようとする。探した言葉を残すため取り合わない
        if (details.reason !== "item-press") setInput(value);
      }}
    >
      {children}
    </Autocomplete.Root>
  );
}

/**
 * 結果を columns 枚ずつの行に分けて並べる。矢印キーの上下で移る先は、この行から決まる。読み込み中は止まる。
 */
function Tiles({ columns }: { columns: number }) {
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
            <Tile key={card.id} card={card} />
          ))}
        </Autocomplete.Row>
      ))}
    </Autocomplete.List>
  );
}

/**
 * カード 1 枚のタイル。部品に分け、続きを読み足したときに、読み終えたタイルを React Compiler が描き直さないようにする。
 * 載せたまま少し待つと、大きな画像を右のパネルの左（キャンバスの上）に出す。小さいと文が読めないため。
 */
function Tile({ card }: { card: CardSearchResult["items"][number] }) {
  const trigger = useRef<HTMLDivElement>(null);
  // 大きな画像は、横はパネル（タブの帯を含む resizable の枠）の左端に、縦はこのタイルにそろえる。
  // タイルの横に出すと、同じパネルのほかの列とタブの帯を覆うため
  const anchor = {
    getBoundingClientRect: () => {
      const tile = trigger.current!.getBoundingClientRect();
      const panel = trigger.current!.closest("[data-slot=resizable-panel]")!;
      return new DOMRect(panel.getBoundingClientRect().left, tile.top, 0, tile.height);
    },
  };
  return (
    <CardSearchItem
      card={card}
      render={<Autocomplete.Item value={card} />}
      // 矢印キーで選ぶと、Base UI は scrollIntoView({ block: "nearest" }) でタイルがぎりぎり見えるまでしか
      // スクロールしない。下に scroll-margin を取り、最後の行を選んだときに下の読み足しの目印まで見せる
      className="group/tile flex w-45 shrink-0 scroll-mt-3 scroll-mb-16 cursor-pointer rounded-lg p-1 outline-none"
    >
      {/* マウスのボタンか Enter を押している間は中身を縮め、離すと戻す */}
      <div className="flex w-full flex-col items-center gap-1 transition-transform duration-100 ease-out group-active/tile:scale-95 in-data-enter-held:group-data-highlighted/tile:scale-95 motion-reduce:transition-none">
        <HoverCard>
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

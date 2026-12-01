import { Autocomplete } from "@base-ui/react/autocomplete";
import { CheckIcon, PlusIcon, SearchIcon } from "lucide-react";
import { type ReactNode, Suspense, useState } from "react";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { CardId } from "@/domain/value-objects/card-id";
import { CardImage } from "@/features/catalog/components/card-image";
import {
  CardSearch,
  CardSearchEmpty,
  CardSearchItem,
  CardSearchMore,
} from "@/features/catalog/components/card-search";
import {
  useCardSearch,
  useCardSearchInput,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";
import { cn } from "@/lib/utils";

/** 1 行に並べるカードの数。Tiles の行の CSS（grid-cols-4）とそろえる。 */
const COLUMNS = 4;

/**
 * 検索欄と結果の板に共通の、半透明の黒いガラスの見た目。
 * 上の内側の縁を白く光らせ、下の内側の縁を暗くし、上から白を薄く重ねて、厚みのある板に見せる。
 * 白い縁取りで、地が明るいキャンバスの上でも板の形が分かるようにする。
 */
const GLASS =
  "bg-black/35 bg-linear-to-b from-white/10 via-white/5 to-transparent ring-1 ring-white/45 backdrop-blur-xs shadow-[inset_0_1px_0_0_rgb(255_255_255/0.5),inset_0_-1px_0_0_rgb(0_0_0/0.4),0_24px_48px_-12px_rgb(0_0_0/0.45)]";

/**
 * 右下の丸い「＋」ボタンと、押すと開くカードを探すダイアログ。
 * ダイアログはカードの絵柄が見えるよう画面の中央に大きく開き、検索欄と結果の板を離して上下に置く。
 * 外を押すか Esc で閉じる。
 */
export function AddCardDialog({ onSelect }: { onSelect: (id: CardId) => void }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="カードを追加"
        className="group grid size-14 place-items-center rounded-full bg-primary text-background shadow-lg ring-offset-2 ring-offset-background transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none"
      >
        <PlusIcon
          aria-hidden
          strokeWidth={2.5}
          className="size-7 transition-transform duration-200 group-data-popup-open:rotate-45 motion-reduce:transition-none"
        />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        overlay={null}
        // ダイアログ自体は地を描かず、検索欄と結果の板を別々に描く
        className="flex h-[min(52rem,calc(100dvh-4rem))] w-[min(76rem,calc(100vw-2rem))] max-w-none flex-col gap-5 bg-transparent p-0 ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">カードを追加</DialogTitle>
        <CardAdder onSelect={onSelect} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * 検索欄と結果の板。矢印キーでカードを選び、Enter かクリックで置く。
 * 置いたカードは見えている範囲の中央、つまりダイアログの後ろに現れてキャンバスでは見えない。
 * そこで、置いたタイルの右上にチェックの印を付けて知らせる。
 * 置いた記録はダイアログを開いている間だけ持つ。閉じるとこの部品ごと消える。
 */
function CardAdder({ onSelect }: { onSelect: (id: CardId) => void }) {
  const [placed, setPlaced] = useState<readonly CardId[]>([]);
  // 矢印キーで選んだときのスクロールをなめらかにするか。キーを 1 回押すと true、長押しで繰り返すと false、
  // 板をポインターで押すと false
  const [smoothScroll, setSmoothScroll] = useState(false);
  const place = (id: CardId) => {
    onSelect(id);
    setPlaced((prev) => [...prev, id]);
  };
  return (
    <CardSearch limit={24} mode="infinite" onSelect={place}>
      <SearchAutocomplete>
        <div className={cn("flex shrink-0 items-center rounded-full", GLASS)}>
          <SearchIcon
            aria-hidden
            className="ml-7 size-7 shrink-0 text-white/80 drop-shadow-sm drop-shadow-black/40"
          />
          <Autocomplete.Input
            render={
              <Input className="h-18 rounded-full border-0 bg-transparent pr-8 pl-4 text-3xl font-semibold text-white text-shadow-sm/50 placeholder:font-normal placeholder:text-white/75 placeholder:text-shadow-sm/40 focus-visible:ring-0 md:text-3xl" />
            }
            aria-label="カードの名前"
            placeholder="カードの名前"
            onKeyDown={(event) => setSmoothScroll(!event.repeat)}
          />
        </div>
        {/*
          カードは板の下端まで見せ、スクロールバーの溝にだけ上下の余白を取って、角丸（40px）に切られないようにする。
          矢印キーで選んだときのスクロールは、Base UI が behavior を指定せずに scrollIntoView を呼ぶので、
          スクロールする要素の scroll-behavior: smooth でなめらかになる。
          smooth にするのはキーで動かしている間だけにする。scroll-behavior は scrollTop への代入にもかかり、
          Base UI のスクロールバーはドラッグ中に scrollTop へ代入し続けるので、つまみがポインターに追いつかなくなる。
          長押しの間も smooth を切る。キーが繰り返されるたびに動きが始め直しになり、選んでいるタイルに
          スクロールが追いつかず、タイルが画面の外にはみ出すため。
          shadcn の ScrollArea はスクロールバーとスクロールする要素に className を渡せないので、板から子に当てる
        */}
        <div
          data-smooth-scroll={smoothScroll || undefined}
          onPointerDown={() => setSmoothScroll(false)}
          className={cn(
            "min-h-0 flex-1 overflow-hidden rounded-[2.5rem] **:data-[slot=scroll-area-scrollbar]:py-8 motion-safe:data-smooth-scroll:**:data-[slot=scroll-area-viewport]:scroll-smooth",
            GLASS,
          )}
        >
          {/* 上下の端で途切れるカードと文字を、端へ向けて 8px で透明にする */}
          <ScrollArea className="h-full mask-[linear-gradient(to_bottom,transparent,black_0.5rem,black_calc(100%-0.5rem),transparent)]">
            <div className="flex flex-col gap-4 p-8 text-sm text-white text-shadow-sm/40">
              <Suspense fallback={<p>読み込み中…</p>}>
                <CardSearchEmpty>
                  <p>見つからない。</p>
                </CardSearchEmpty>
                <Tiles placed={placed} />
                <CardSearchMore className="py-2 text-center">読み込み中…</CardSearchMore>
              </Suspense>
            </div>
          </ScrollArea>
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
 * 結果を COLUMNS 枚ずつの行に分けて並べる。矢印キーの上下で移る先は、この行から決まる。
 * placed（開いてから置いたカードの id。置いた順）にあるカードには、置いた印を付ける。読み込み中は止まる。
 */
function Tiles({ placed }: { placed: readonly CardId[] }) {
  const { loading } = useCardSearch();
  const { items } = useCardSearchResult();
  const rows = Array.from({ length: Math.ceil(items.length / COLUMNS) }, (_, row) =>
    items.slice(row * COLUMNS, (row + 1) * COLUMNS),
  );
  return (
    <Autocomplete.List
      data-loading={loading || undefined}
      className="flex flex-col gap-8 text-foreground data-loading:opacity-60"
    >
      {rows.map((row) => (
        <Autocomplete.Row key={row[0]!.id} className="grid grid-cols-4 gap-8">
          {row.map((card) => {
            const count = placed.filter((id) => id === card.id).length;
            return (
              <CardSearchItem
                key={card.id}
                card={card}
                render={<Autocomplete.Item value={card} />}
                // 矢印キーで選ぶと、Base UI は scrollIntoView({ block: "nearest" }) でタイルがぎりぎり見えるまでしか
                // スクロールしない。下に scroll-margin を取り、最後の行を選んだときに下の読み足しの目印まで見せる
                className="flex scroll-mt-4 scroll-mb-20 cursor-pointer group/tile flex-col items-center gap-3 rounded-2xl p-2 outline-none transition-transform duration-150 ease-out data-highlighted:scale-[1.04] motion-reduce:transition-none motion-reduce:data-highlighted:scale-100"
              >
                <div className="relative w-full">
                  <CardImage
                    cardId={card.id}
                    // 選んでいるカードは、primary の太い縁と白いすき間で囲み、影を濃くして浮かせる
                    className="aspect-5/7 w-full rounded-xl shadow-md ring-1 ring-foreground/10 ring-offset-background transition-shadow group-data-highlighted/tile:shadow-2xl group-data-highlighted/tile:ring-4 group-data-highlighted/tile:ring-primary group-data-highlighted/tile:ring-offset-3"
                  />
                  {count > 0 && (
                    <span
                      // 置くたびに key が変わり、印が出直す。同じカードを続けて置いても気づける
                      key={count}
                      role="img"
                      aria-label="置いた"
                      className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-3 ring-background animate-in duration-300 ease-out zoom-in-0 motion-reduce:animate-none"
                    >
                      <CheckIcon aria-hidden strokeWidth={3} className="size-4.5" />
                    </span>
                  )}
                </div>
                <span className="line-clamp-2 text-center text-2xl leading-snug font-semibold text-white text-shadow-sm/50 group-data-highlighted/tile:font-bold">
                  {card.front.characteristics.name}
                </span>
              </CardSearchItem>
            );
          })}
        </Autocomplete.Row>
      ))}
    </Autocomplete.List>
  );
}

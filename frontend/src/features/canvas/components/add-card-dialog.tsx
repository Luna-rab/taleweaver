import { Autocomplete } from "@base-ui/react/autocomplete";
import { CheckIcon, PlusIcon } from "lucide-react";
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

/** 1 行に並べるカードの数。Tiles の行の CSS（grid-cols-4）とそろえる。 */
const COLUMNS = 4;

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
        // ダイアログ自体は地を描かず、検索欄と結果の板を別々に描く
        className="flex h-[min(52rem,calc(100dvh-4rem))] w-[min(64rem,calc(100vw-2rem))] max-w-none flex-col gap-4 bg-transparent p-0 ring-0 sm:max-w-none"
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
  const place = (id: CardId) => {
    onSelect(id);
    setPlaced((prev) => [...prev, id]);
  };
  return (
    <CardSearch limit={24} mode="infinite" onSelect={place}>
      <SearchAutocomplete>
        <div className="shrink-0 rounded-2xl bg-background/70 shadow-xl ring-1 ring-foreground/10 backdrop-blur-xl">
          <Autocomplete.Input
            render={
              <Input className="h-16 border-0 bg-transparent px-6 text-xl focus-visible:ring-0 md:text-xl" />
            }
            aria-label="カードの名前"
            placeholder="カードの名前"
          />
        </div>
        {/* 上下に余白を取り、スクロールバーが板の角丸に切られないようにする */}
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-background/70 py-4 shadow-xl ring-1 ring-foreground/10 backdrop-blur-xl">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-4 px-6 py-2 text-sm text-muted-foreground">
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
      className="flex flex-col gap-4 text-foreground data-loading:opacity-60"
    >
      {rows.map((row) => (
        <Autocomplete.Row key={row[0]!.id} className="grid grid-cols-4 gap-4">
          {row.map((card) => {
            const count = placed.filter((id) => id === card.id).length;
            return (
              <CardSearchItem
                key={card.id}
                card={card}
                render={<Autocomplete.Item value={card} />}
                // 矢印キーで選ぶと、Base UI は scrollIntoView({ block: "nearest" }) でタイルがぎりぎり見えるまでしか
                // スクロールしない。下に scroll-margin を取り、最後の行を選んだときに下の読み足しの目印まで見せる
                className="flex scroll-mt-4 scroll-mb-20 cursor-pointer flex-col gap-2 rounded-xl p-2 outline-none data-highlighted:bg-foreground/8"
              >
                <div className="relative">
                  <CardImage
                    cardId={card.id}
                    className="aspect-5/7 w-full rounded-lg shadow-md ring-1 ring-foreground/10"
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
                <span className="line-clamp-2 text-base font-medium text-foreground">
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

import { Autocomplete } from "@base-ui/react/autocomplete";
import { type ReactNode, Suspense } from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { CardId } from "@/domain/value-objects/card-id";
import { CardImage } from "@/features/catalog/components/card-image";
import {
  CardSearch,
  CardSearchCount,
  CardSearchEmpty,
  CardSearchItem,
  CardSearchMore,
} from "@/features/catalog/components/card-search";
import {
  useCardSearch,
  useCardSearchInput,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";

/** 1 行に並べるカードの数。Tiles の行の CSS（grid-cols-3）とそろえる。 */
const COLUMNS = 3;

/**
 * キャンバスに置くカードを選ぶパネル。検索欄を上に固定し、結果をスクロールさせて、終わりまで来たら読み足す。
 * 検索欄と結果を Base UI の Autocomplete として組み、矢印キーでカードを選んで Enter で置けるようにする。
 */
export function CardPicker({ onSelect }: { onSelect: (id: CardId) => void }) {
  return (
    <CardSearch limit={24} mode="infinite" onSelect={onSelect}>
      <SearchAutocomplete>
        <div className="flex h-full flex-col">
          <div className="border-b p-3">
            <Autocomplete.Input
              render={<Input />}
              aria-label="カードの名前"
              placeholder="カードの名前"
            />
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-2 p-3 text-sm text-muted-foreground">
              <Suspense fallback={<p>読み込み中…</p>}>
                <CardSearchEmpty>
                  <p>見つからない。</p>
                </CardSearchEmpty>
                <CardSearchCount />
                <Tiles />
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

/** 結果を COLUMNS 枚ずつの行に分けて並べる。矢印キーの上下で移る先は、この行から決まる。読み込み中は止まる。 */
function Tiles() {
  const { loading } = useCardSearch();
  const { items } = useCardSearchResult();
  const rows = Array.from({ length: Math.ceil(items.length / COLUMNS) }, (_, row) =>
    items.slice(row * COLUMNS, (row + 1) * COLUMNS),
  );
  return (
    <Autocomplete.List
      data-loading={loading || undefined}
      className="flex flex-col gap-2 text-foreground data-loading:opacity-60"
    >
      {rows.map((row) => (
        <Autocomplete.Row key={row[0]!.id} className="grid grid-cols-3 gap-2">
          {row.map((card) => (
            <CardSearchItem
              key={card.id}
              card={card}
              render={<Autocomplete.Item value={card} />}
              className="flex cursor-pointer flex-col gap-1 rounded-md p-1 hover:bg-muted data-highlighted:bg-muted data-highlighted:ring-2 data-highlighted:ring-ring"
            >
              <CardImage cardId={card.id} className="aspect-5/7 w-full rounded-sm" />
              <span className="line-clamp-2 text-xs">{card.front.characteristics.name}</span>
            </CardSearchItem>
          ))}
        </Autocomplete.Row>
      ))}
    </Autocomplete.List>
  );
}

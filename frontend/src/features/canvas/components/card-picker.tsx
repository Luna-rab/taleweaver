import { Suspense } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { CardId } from "@/domain/value-objects/card-id";
import { CardImage } from "@/features/catalog/components/card-image";
import {
  CardSearch,
  CardSearchCount,
  CardSearchEmpty,
  CardSearchInput,
  CardSearchItem,
  CardSearchList,
  CardSearchMore,
} from "@/features/catalog/components/card-search";

/** キャンバスに置くカードを選ぶパネル。検索欄を上に固定し、結果をスクロールさせて、終わりまで来たら読み足す。 */
export function CardPicker({ onSelect }: { onSelect: (id: CardId) => void }) {
  return (
    <CardSearch limit={24} mode="infinite" onSelect={onSelect}>
      <div className="flex h-full flex-col">
        <div className="border-b p-3">
          <CardSearchInput aria-label="カードの名前" placeholder="カードの名前" />
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-2 p-3 text-sm text-muted-foreground">
            <Suspense fallback={<p>読み込み中…</p>}>
              <CardSearchEmpty>
                <p>見つからない。</p>
              </CardSearchEmpty>
              <CardSearchCount />
              <CardSearchList className="grid grid-cols-3 gap-2 text-foreground data-loading:opacity-60">
                {(card) => (
                  <CardSearchItem
                    key={card.id}
                    card={card}
                    className="flex flex-col gap-1 rounded-md p-1 hover:bg-muted"
                  >
                    <CardImage cardId={card.id} className="aspect-5/7 w-full rounded-sm" />
                    <span className="line-clamp-2 text-xs">{card.front.characteristics.name}</span>
                  </CardSearchItem>
                )}
              </CardSearchList>
              <CardSearchMore className="py-2 text-center">読み込み中…</CardSearchMore>
            </Suspense>
          </div>
        </ScrollArea>
      </div>
    </CardSearch>
  );
}

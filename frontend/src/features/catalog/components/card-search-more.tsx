import { type ComponentProps, useEffect, useRef } from "react";

import { useCardSearchIn, useCardSearchResult } from "@/features/catalog/use-card-search";

/**
 * mode="infinite" で一覧の後ろに置く目印。見えたら続きを読み足す。続きがなければ何も出さない。
 * children は目印の中に出す（例: 「読み込み中…」）。読み足している間は data-loading が付く。読み込み中は止まる。
 */
export function CardSearchMore(props: ComponentProps<"div">) {
  useCardSearchIn("infinite", "CardSearchMore");
  const { items, hasMore, loadMore, loadingMore } = useCardSearchResult();
  if (!hasMore) return null;
  // 読み足すたびに目印を作り直して見張り直す。目印が見えたままなら、見張り始めたときの通知で続けて読み足す。
  // 見えたままだと、見張り続けても次の通知は来ないため
  return (
    <MoreMarker
      key={items.length}
      onVisible={loadMore}
      data-loading={loadingMore || undefined}
      {...props}
    />
  );
}

/** 見えたら onVisible を呼ぶ。root を渡さなくても、スクロールする領域の外に隠れている間は見えていないとみなされる。 */
function MoreMarker({ onVisible, ...props }: ComponentProps<"div"> & { onVisible: () => void }) {
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) onVisible();
    });
    observer.observe(marker.current!);
    return () => observer.disconnect();
  }, [onVisible]);
  return <div ref={marker} {...props} />;
}

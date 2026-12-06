import { NodeToolbar, Position } from "@xyflow/react";
import { cn } from "cn";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { CanvasItem, Pile } from "@/features/canvas/domain/canvas/canvas";

/**
 * 選んでいるカードと束に出す、枚数を増やす・減らすボタン。ReactFlow の子に置く。
 * 枚数は束の重なりで見えるので出さない。
 */
export function CountToolbars({
  items,
  onIncrease,
  onDecrease,
}: {
  /** ボタンを出すもの。束に入っていないカードと束。 */
  items: readonly CanvasItem[];
  onIncrease: (item: CanvasItem) => void;
  onDecrease: (pile: Pile) => void;
}) {
  return items.map((item) => {
    // 1 枚のカードと、同時に編集した結果の 1 枚だけの束は、最後の 1 枚を減らさない
    const decreasable = item.kind === "pile" && item.cards.length > 1 ? item : null;
    return (
      <NodeToolbar
        key={item.id}
        nodeId={item.id}
        isVisible
        // 上の端の外に置き、カードの名前を隠さない。束は下へ広げて描くので、上の端は枚数を変えても、
        // カードが束になっても動かず、続けて押せる
        position={Position.Top}
        offset={8}
        // NodeToolbar は style の z-index にノードの描く順＋1 を書く。ノードをまとめた層（z-index 2）と比べられ、
        // 下のほうに描くものでは隠れるので、決まった値で上書きする
        className="z-3! flex items-center gap-px"
      >
        {/* 減らせないときも隠さずに無効にする。隠すと＋だけになり、何ができるのか分かりにくい */}
        <CountButton
          label="1 枚減らす"
          className="rounded-l-full pl-1"
          disabled={decreasable === null}
          onClick={() => decreasable !== null && onDecrease(decreasable)}
        >
          <MinusIcon />
        </CountButton>
        <CountButton
          label="1 枚増やす"
          className="rounded-r-full pr-1"
          onClick={() => onIncrease(item)}
        >
          <PlusIcon />
        </CountButton>
      </NodeToolbar>
    );
  });
}

function CountButton({
  label,
  className,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  /** カプセルのどちらの半分か。丸める側の角 */
  className: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      disabled={disabled}
      // 2 つのボタンを並べて 1 本のカプセルに見せる。カードを追加するダイアログ（add-card-dialog.tsx の GLASS）と
      // 同じ作りのガラスにする。上から下へ薄れる白で光の反射を、内側の上の縁の白と下の縁の影で厚みを出す。
      // 地は白にし、アイコンは暗くする。白いアイコンは、カードの明るい名前の帯の上で見えなくなるため。
      // ぼかしは弱くし、後ろのカードの絵の形が透けて見えるようにする。
      // 無効のときは、全体を薄くするとカプセルの片方が欠けて見えるので、アイコンだけ薄くする
      className={cn(
        "h-8 w-14 rounded-none [&_svg:not([class*='size-'])]:size-4.5 bg-white/40 bg-linear-to-b from-white/60 via-white/20 to-transparent text-neutral-800 backdrop-blur-xs backdrop-saturate-150 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.9),inset_0_-1px_0_0_rgb(0_0_0/0.15),0_6px_16px_-4px_rgb(0_0_0/0.45)] transition-colors hover:bg-white/60 hover:text-neutral-950 active:bg-white/75 disabled:text-neutral-800/30 disabled:opacity-100 dark:hover:bg-white/60",
        className,
      )}
      // 押してもフォーカスを取らない。残ると、後で Space か Enter を押したときに、もう一度押したことになる
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

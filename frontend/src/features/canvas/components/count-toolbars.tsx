import { NodeToolbar, Position } from "@xyflow/react";
import { cn } from "cn";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { CanvasItem, Pile } from "@/features/canvas/domain/canvas/canvas";

/**
 * 選んでいるカードと束に出す、枚数を増やす・減らすボタン。ReactFlow の子に置く。
 * 1 枚のカードには減らすボタンを出さない。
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
    const count = item.kind === "pile" ? item.cards.length : 1;
    // 同時に編集した結果、1 枚だけの束もありうる。最後の 1 枚は減らさない
    const decreasable = item.kind === "pile" && count > 1 ? item : null;
    return (
      <NodeToolbar
        key={item.id}
        nodeId={item.id}
        isVisible
        // 上の端の内側に置く。束は下へ広げて描くので、上の端は枚数を変えても、カードが束になっても動かず、
        // 続けて押せる。offset を負にすると内側に入る。ボタンの高さ（28px）＋ 8px
        position={Position.Top}
        offset={-36}
        // NodeToolbar は style の z-index にノードの描く順＋1 を書く。ノードをまとめた層（z-index 2）と比べられ、
        // 下のほうに描くものでは隠れるので、決まった値で上書きする
        className="pointer-events-none z-3! flex items-center gap-1"
      >
        {/* 1 枚のときも場所だけは空けておく。詰めると＋が横にずれ、続けて押すと別のところを押すため */}
        <CountButton
          label="1 枚減らす"
          className={cn(decreasable === null && "invisible")}
          onClick={() => decreasable !== null && onDecrease(decreasable)}
        >
          <MinusIcon />
        </CountButton>
        <span className="min-w-8 rounded-md bg-background/90 px-1.5 py-0.5 text-center text-sm font-semibold tabular-nums shadow-md">
          {count}
        </span>
        <CountButton label="1 枚増やす" onClick={() => onIncrease(item)}>
          <PlusIcon />
        </CountButton>
      </NodeToolbar>
    );
  });
}

function CountButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="icon-sm"
      variant="secondary"
      aria-label={label}
      // 枚数の表示の上は素通りさせ、下のカードや束を選んだり動かしたりできるようにする。ボタンだけが受ける
      className={cn("pointer-events-auto shadow-md", className)}
      // 押してもフォーカスを取らない。残ると、後で Space か Enter を押したときに、もう一度押したことになる
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

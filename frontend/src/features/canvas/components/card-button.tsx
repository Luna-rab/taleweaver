import { cn } from "cn";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";

/** カードのノードの中に置くボタン。押しても、カードを動かしたり選んだりする操作にしない。見た目は使う側が決める。 */
export function CardButton({
  className,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Button>, "className" | "onClick" | "onMouseDown"> & {
  className?: string;
  onClick: () => void;
}) {
  return (
    <Button
      {...props}
      // nodrag: ボタンを押したまま動かしても、カードを動かさない
      // nokey: Shift を押しながら押しても、囲んで選ぶ操作を始めない
      className={cn("nodrag nokey", className)}
      // 押してもフォーカスを取らない。残ると、後で Space か Enter を押したときに、もう一度押したことになる
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        // カードを押したことにしない。Shift を押しながらだと、カードの選択が外れるため
        event.stopPropagation();
        onClick();
      }}
      // 続けて押しても、カードの詳細を開かない
      onDoubleClick={(event) => event.stopPropagation()}
    />
  );
}

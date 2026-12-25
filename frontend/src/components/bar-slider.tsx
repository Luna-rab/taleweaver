import { cn } from "cn";
import type { ComponentProps } from "react";

import { Slider } from "@/components/ui/slider";

/**
 * 細い線に縦棒のつまみを付けたスライダー。つまみの数は、value に渡す値の数で決まる。
 * つまみの周りの縁（棒は縁を除いた 2×10px）を地と同じ色にして線を切り、棒を見分けやすくする。
 * 線は、端が見えるよう shadcn の既定より濃くする。
 */
export function BarSlider<V extends readonly [number, ...number[]]>({
  className,
  muted = false,
  onValueChange,
  onValueCommitted,
  ...props
}: Omit<
  ComponentProps<typeof Slider>,
  "className" | "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
> & {
  className?: string;
  /** つまみと選んだ範囲を primary ではなく灰色にする。何も選んでいないことを示すときに使う。 */
  muted?: boolean;
  value: V;
  onValueChange: (value: V) => void;
  /** ドラッグを終えたときと、キーで動かしたときに呼ぶ。 */
  onValueCommitted?: (value: V) => void;
}) {
  return (
    <Slider
      {...props}
      className={cn(
        "**:data-[slot=slider-track]:rounded-none **:data-[slot=slider-track]:bg-foreground/20 **:data-[slot=slider-track]:data-horizontal:h-0.5",
        "**:data-[slot=slider-thumb]:h-3.5 **:data-[slot=slider-thumb]:w-1.5 **:data-[slot=slider-thumb]:rounded-[3px]",
        "**:data-[slot=slider-thumb]:border-2 **:data-[slot=slider-thumb]:border-background",
        "**:data-[slot=slider-thumb]:bg-primary **:data-[slot=slider-thumb]:bg-clip-padding",
        muted &&
          "**:data-[slot=slider-range]:bg-foreground/20 **:data-[slot=slider-thumb]:bg-foreground/50",
        // shadcn の既定のリングは、つまみの中の input がフォーカスを持つキーボードの操作では出ないので足す
        "**:data-[slot=slider-thumb]:has-focus-visible:ring-3",
        className,
      )}
      // Base UI は、配列で渡した値を同じ数の配列で返す
      onValueChange={(value) => onValueChange(value as V)}
      onValueCommitted={(value) => onValueCommitted?.(value as V)}
    />
  );
}

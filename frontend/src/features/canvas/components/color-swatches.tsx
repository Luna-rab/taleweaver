import { cn } from "cn";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import type { FrameColor } from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";

/** 色を丸で並べ、押して選ぶ欄。選んでいる色を selection の輪で囲む。色ごとのクラスは appearance/colors のものを渡す。 */
export function ColorSwatches<C extends InkColor | FrameColor>({
  colors,
  classes,
  value,
  onChange,
}: {
  colors: readonly C[];
  classes: Record<C, string>;
  value: C;
  onChange: (color: C) => void;
}) {
  const { t } = useTranslation();
  // t の型は、型引数 C を含むキーを受け付けないので、C の元の型で受ける
  const nameOf = (color: InkColor | FrameColor) => t(`color.${color}`);
  return (
    <div className="flex shrink-0">
      {colors.map((color) => (
        <LabeledTooltip
          key={color}
          label={nameOf(color)}
          render={
            <button
              type="button"
              aria-pressed={value === color}
              // 押してもフォーカスを取らない。テキストを打ちながら色を替えられるようにするため
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChange(color)}
              className="group grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-selection/60"
            >
              <span
                aria-hidden
                className={cn(
                  // 内側の細い線は、黒い丸を暗い地と見分けるため
                  "size-4 rounded-full bg-current inset-ring inset-ring-foreground/35 ring-offset-2 ring-offset-background group-hover:ring-2 group-hover:ring-foreground/15 group-aria-pressed:ring-2 group-aria-pressed:ring-selection",
                  classes[color],
                )}
              />
            </button>
          }
        />
      ))}
    </div>
  );
}

import { cn } from "cn";

import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";
import { CardImage } from "@/features/catalog/components/card-image";

/**
 * 卓に置いた実物のカードに見せる面。角の丸さは、実物のカードの角を幅 150px に縮めた大きさにする。
 * 縁の黒いカード同士を重ねても境目が見えるよう、外側に細く明るい線を引く。
 */
const FACE = "size-full rounded-[7px] bg-card ring-1 ring-background/60";

/**
 * キャンバスのカードの、いちばん手前の面。lifted は持ち上げている（ドラッグしている）ときで、影を広げる。
 * 大きさは親が決める。
 */
export function CardFace({
  side,
  lifted = false,
  className,
  ...print
}: CardPrint & {
  side: CardSide;
  lifted?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        FACE,
        // 接地の濃く短い影と、広く淡い影を重ねる
        "relative shadow-[0_1px_2px_--alpha(var(--shade)/18%),0_8px_18px_-8px_--alpha(var(--shade)/35%)] transition-shadow duration-150 ease-out motion-reduce:transition-none",
        lifted && "shadow-[0_16px_32px_-8px_--alpha(var(--shade)/45%)]",
        className,
      )}
    >
      <CardImage {...print} side={side} className="size-full rounded-[7px]" />
    </div>
  );
}

/** 手前のカードの後ろに重ねたカード。手前の面より影を薄くする。tilt で傾きとずれを渡す。 */
export function CardFaceBehind({
  side,
  tilt,
  ...print
}: CardPrint & { side: CardSide; tilt: string }) {
  return (
    <div
      aria-hidden
      className={cn(FACE, "absolute inset-0 shadow-[0_1px_2px_--alpha(var(--shade)/18%)]", tilt)}
    >
      <CardImage {...print} side={side} className="size-full rounded-[7px]" />
    </div>
  );
}

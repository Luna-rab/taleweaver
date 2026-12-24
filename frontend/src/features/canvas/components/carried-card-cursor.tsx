import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { CardFace } from "@/features/canvas/components/card-face";
import { CARD_HEIGHT, CARD_WIDTH } from "@/features/canvas/domain/layout";
import type { CarryingCard } from "@/features/canvas/use-carry-card";
import type { Pointer } from "@/features/canvas/use-flow-point";

/**
 * 「カードを追加」のパネルからドラッグしているカードを、カーソルに付けて描く。キャンバスの上でドラッグしているカードと
 * 同じ大きさと見た目にし、中心をカーソルに合わせる。パネルの上でも、ドラッグしていると分かるようにするため。
 * カーソルの位置はこの部品だけが持ち、動くたびにパネルやキャンバスを描き直さない。
 */
export function CarriedCardCursor({ carrying }: { carrying: CarryingCard }) {
  const [pointer, setPointer] = useState<Pointer>(carrying.pointer);
  useEffect(() => {
    const onMove = (event: PointerEvent) =>
      setPointer({ clientX: event.clientX, clientY: event.clientY });
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-50"
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        // 中心をカーソルに合わせてから、キャンバスの拡大率に合わせる。持ち上げているように少し大きくする
        transform: `translate(${pointer.clientX - CARD_WIDTH / 2}px, ${pointer.clientY - CARD_HEIGHT / 2}px) scale(${carrying.zoom * 1.02})`,
      }}
    >
      <CardFace cardId={carrying.cardId} side="front" lifted />
    </div>,
    document.body,
  );
}

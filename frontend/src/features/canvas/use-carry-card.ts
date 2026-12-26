import { type PointerEvent, useRef, useState } from "react";

import type { CardPrint } from "@/domain/value-objects/card-print";
import { useCardPlacement } from "@/features/canvas/use-card-placement";
import type { Pointer } from "@/features/canvas/use-flow-point";

/** ドラッグしているカードと、描く大きさ（キャンバスの拡大率）と、ドラッグとみなした時点のポインターの位置。 */
export type CarryingCard = {
  readonly print: CardPrint;
  readonly zoom: number;
  readonly pointer: Pointer;
};

/** 押してからこれだけ動かしたら、押しただけではなくドラッグとみなす（px）。 */
const DRAG_THRESHOLD = 4;

/**
 * 「カードを追加」のパネルのカードを、キャンバスへドラッグして置く。start をカードの pointerdown で呼ぶ。
 * carrying は、ドラッグしている間はそのカード、していなければ null。ドラッグを始めたときと終えたときだけ変わる。
 *
 * ブラウザのドラッグ（draggable）は使わない。検索の結果の項目（Base UI の Autocomplete.Item）は、検索欄から
 * フォーカスを外さないよう pointerdown と mousedown を preventDefault するので、ブラウザがドラッグを始めない。
 * ポインターは捕まえず、window で追う。キャンバスの上のカーソルは、ほかの人にもそのまま届く。
 */
export function useCarryCard() {
  const placement = useCardPlacement();
  const [carrying, setCarrying] = useState<CarryingCard | null>(null);
  // 押してから離すまでの段階。押しただけ（pressed）なら、離すとクリックとしてカードを中央に置く。
  // Esc でやめた（cancelled）後も、離すまでは追う。離したときのクリックを捨てるため
  const phase = useRef<"pressed" | "carrying" | "cancelled">("pressed");
  // 今のドラッグをやめ、window のリスナーを外す。phase を共有するので、ドラッグは同時に 1 つだけにする
  const abandon = useRef<(() => void) | null>(null);

  const start = (print: CardPrint, down: PointerEvent) => {
    if (!down.isPrimary || down.button !== 0) return;
    // 指で動かしたら、一覧のスクロールにする。指で置くときは、タップして中央に置く
    if (down.pointerType === "touch") return;
    abandon.current?.();
    phase.current = "pressed";
    const listening = new AbortController();
    const ours = (event: globalThis.PointerEvent) => event.pointerId === down.pointerId;

    const onMove = (event: globalThis.PointerEvent) => {
      if (!ours(event)) return;
      // ウィンドウの外で離すと、pointerup が届かない。戻ってきて、ボタンを押していなければやめる
      if ((event.buttons & 1) === 0) return abandon.current?.();
      if (phase.current === "cancelled") return;
      if (phase.current === "pressed") {
        if (
          Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < DRAG_THRESHOLD
        ) {
          return;
        }
        phase.current = "carrying";
        setCarrying({
          print,
          zoom: placement.current?.zoom() ?? 1,
          pointer: { clientX: event.clientX, clientY: event.clientY },
        });
      }
      placement.current?.dragOver(print, event);
    };
    const cancel = () => {
      if (phase.current === "carrying") placement.current?.cancel();
      phase.current = "cancelled";
      setCarrying(null);
    };
    const stop = () => {
      listening.abort();
      abandon.current = null;
    };
    const onUp = (event: globalThis.PointerEvent) => {
      if (!ours(event)) return;
      stop();
      if (phase.current === "pressed") return;
      if (phase.current === "carrying") placement.current?.drop(print, event);
      setCarrying(null);
      // タイルの上で離すと、Autocomplete が mouseup か click で選んだとみなし、カードを中央にも置く。
      // どちらも pointerup に続けて届くので、そのときだけ捨てる
      swallowAfterPointerUp("mouseup");
      swallowAfterPointerUp("click");
    };
    abandon.current = () => {
      stop();
      cancel();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    const options = { signal: listening.signal };
    window.addEventListener("pointermove", onMove, options);
    window.addEventListener("pointerup", onUp, options);
    // ブラウザがポインターを取り上げたとき（ペンでスクロールを始めたときなど）は、離したことも届かない
    window.addEventListener(
      "pointercancel",
      (event) => ours(event) && abandon.current?.(),
      options,
    );
    window.addEventListener("keydown", onKey, options);
  };

  return { carrying, start };
}

/** pointerup のすぐ後に届く type のイベントを、React に渡す前に捨てる。 */
function swallowAfterPointerUp(type: "mouseup" | "click") {
  window.addEventListener(type, swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener(type, swallow, { capture: true }));
}

const swallow = (event: MouseEvent) => {
  event.stopPropagation();
  event.preventDefault();
};

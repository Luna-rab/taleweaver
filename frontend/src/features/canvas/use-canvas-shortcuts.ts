import type { RefObject } from "react";

/** キャンバスのショートカットを効かせる条件。どのショートカットも同じ条件で効かせるよう、hook に渡して useHotkeys に広げる。 */
export type CanvasShortcuts = {
  readonly preventDefault: boolean;
  readonly ignoreEventWhen: (event: KeyboardEvent) => boolean;
};

/**
 * キャンバスの外にあって、フォーカスがあるあいだキャンバスのショートカットを止める要素。
 * tabindex="-1" は含めない。キャンバスの地を押すと、フォーカスはキャンバスを囲むスクロールの枠（tabindex="-1"）に移るため。
 * ボードに浮かせるパネル（FloatingPanel）は、余白を押すとパネルそのものにフォーカスが移るので、別に挙げる。
 * メニューも、マウスで開くとメニューの枠（tabindex="-1"）にフォーカスが移り、パネルの外（body）に描かれるので、別に挙げる。
 */
const OUTSIDE_CONTROLS =
  'a[href], button, input, select, textarea, [data-floating-panel], [role="menu"], [tabindex]:not([tabindex="-1"])';

/**
 * キャンバスのショートカットを効かせる条件を作る。pane はキャンバスを囲む要素。
 * キーは document で受けるので、キャンバスの外（浮かせたパネル・左のキャンバスの一覧）にフォーカスがあるときは
 * 効かせない。効かせると、カードを探す結果の余白を押してから、打ち間違いを消すつもりで打った Backspace で、
 * 選んでいるカードが消えるため。
 * 「キャンバスの中にフォーカスがあるときだけ効かせる」にはしない。キャンバスの地を押しても、フォーカスはキャンバスの中に
 * 入らないため。
 */
export function useCanvasShortcuts(pane: RefObject<HTMLElement | null>): CanvasShortcuts {
  return {
    preventDefault: true,
    ignoreEventWhen: (event: KeyboardEvent) =>
      event.target instanceof Element &&
      !(pane.current?.contains(event.target) ?? false) &&
      event.target.closest(OUTSIDE_CONTROLS) !== null,
  };
}

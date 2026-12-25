/** ボードから浮いているもの（ペンのトレイ・浮かせたパネル・拡大縮小）の面。ガラスの見た目は index.css の glass で決める。 */
export const SCREEN_CONTROL = "light glass text-control-foreground";

/** 左の一覧と「カードを追加」のパネルを閉じている間、キャンバスの角に出す、開くボタン。位置と大きさは使う側が決める。 */
export const SCREEN_OPENER = `${SCREEN_CONTROL} absolute z-10 grid cursor-pointer place-items-center rounded-full outline-offset-2 outline-selection hover:text-foreground hover:[--glass-tint:--alpha(var(--color-white)/85%)] focus-visible:outline-3`;

/**
 * 浮いたものの上に開くもの（枠のパネル・右クリックのメニュー）。shadcn の Popover や ContextMenu の中身に当てる。
 * bg-transparent は、shadcn の地の色を消してガラスを透かすため。カードの真上に開いても文字が読めるよう、道具より濃く塗る。
 */
export const SCREEN_POPUP =
  "light glass rounded-2xl bg-transparent p-2 text-popover-foreground [--glass-tint:--alpha(var(--color-white)/80%)]";

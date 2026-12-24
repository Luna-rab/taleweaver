/**
 * キャンバスに重なる道具（ペンのトレイ・拡大縮小・浮かせたパネル・下の SCREEN_OPENER）の地と縁と影。
 * 地は透かさない。後ろのカードの色が混ざると、数や名前が読みにくくなるため。
 * 地がキャンバスと同じ色なので、影で浮かせて、下を通るカードや枠との境目を見せる。
 */
export const SCREEN_CONTROL =
  "border border-foreground/14 bg-background text-control-foreground shadow-[0_1px_2px_--alpha(var(--shade)/8%),0_4px_16px_-4px_--alpha(var(--shade)/18%)]";

/** 左の一覧と「カードを追加」のパネルを閉じている間、キャンバスの角に出す、開くボタン。位置と大きさは使う側が決める。 */
export const SCREEN_OPENER = `${SCREEN_CONTROL} absolute z-10 grid cursor-pointer place-items-center rounded-full ring-offset-background outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2`;

/**
 * キャンバスの上に開くもの（枠のパネル・右クリックのメニュー）。shadcn の Popover や ContextMenu の中身に当てる。
 * 縁は SCREEN_CONTROL の線で描くので、shadcn の輪（ring）は消す。
 */
export const SCREEN_POPUP = `${SCREEN_CONTROL} rounded-xl p-2 text-popover-foreground ring-0`;

/**
 * キャンバスに重なる道具（ペンのトレイ・拡大縮小・右のパネル・下の SCREEN_OPENER）の地と縁と影。
 * 透けない白にする。後ろのカードの色が混ざると、数や名前が読みにくくなるため。
 * 地がキャンバスと同じ白なので、影で浮かせて、下を通るカードや枠との境目を見せる。
 */
export const SCREEN_CONTROL =
  "border border-black/14 bg-white text-neutral-700 shadow-[0_1px_2px_rgb(15_23_42/0.08),0_4px_16px_-4px_rgb(15_23_42/0.18)]";

/** 左の一覧と右のパネルを閉じている間、キャンバスの上の角に出す、開くボタン。左右の位置は使う側が決める。 */
export const SCREEN_OPENER = `${SCREEN_CONTROL} absolute top-4 z-10 grid size-9 cursor-pointer place-items-center rounded-xl ring-offset-background outline-none hover:bg-neutral-100 hover:text-neutral-950 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2`;

/**
 * キャンバスの上に開くもの（枠のパネル・右クリックのメニュー）。shadcn の Popover や ContextMenu の中身に当てる。
 * 縁は SCREEN_CONTROL の線で描くので、shadcn の輪（ring）は消す。
 */
export const SCREEN_POPUP = `${SCREEN_CONTROL} rounded-xl p-2 text-popover-foreground ring-0`;

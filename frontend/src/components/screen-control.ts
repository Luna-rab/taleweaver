/**
 * ボードから浮いて見せる縁と影。縁は白を薄めた細い線を内側に引き、上の端だけ光が当たったように明るくする。
 * 外側に線を引くと、白いボードの上で灰色ににじむ。影は、接地の短い影と、広く淡い影を重ねる。
 * 使う側が影だけを替えられるよう、縁は shadow と別のクラスで描く。
 */
const FLOATING =
  "inset-ring inset-ring-white/7 inset-shadow-[0_1px_0_--alpha(var(--color-white)/10%)] shadow-[0_1px_2px_--alpha(var(--shade)/12%),0_8px_24px_-8px_--alpha(var(--shade)/22%)]";

/**
 * ボードに重なるもの（ペンのトレイ・浮かせたパネル・拡大縮小）の地と縁と影。ボードの中にも置くので dark を付ける。
 * 地は透かさない。後ろのカードの色が混ざると、数や名前が読みにくくなるため。
 */
export const SCREEN_CONTROL = `dark ${FLOATING} bg-background text-control-foreground`;

/** 左の一覧と「カードを追加」のパネルを閉じている間、キャンバスの角に出す、開くボタン。位置と大きさは使う側が決める。 */
export const SCREEN_OPENER = `${SCREEN_CONTROL} absolute z-10 grid cursor-pointer place-items-center rounded-full ring-offset-canvas outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-selection focus-visible:ring-offset-2`;

/**
 * 浮いたものの上に開くもの（枠のパネル・右クリックのメニュー）。shadcn の Popover や ContextMenu の中身に当てる。
 * 縁は FLOATING の線で描くので、shadcn の輪（ring）は消す。
 */
export const SCREEN_POPUP = `${FLOATING} rounded-xl bg-popover p-2 text-popover-foreground ring-0`;

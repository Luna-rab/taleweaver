/**
 * キャンバスの上に置く部品（枚数のボタン・枠の名前の札・拡大縮小のボタン・キャンバスの一覧を開くボタン）の見た目。
 * キャンバスをホワイトボードに見立て、そこに貼った半透明のアクリルのマグネットに見せる。
 * - 白を厚めに敷き、後ろを強くぼかして彩度を上げる。カードの上に重なったときは、絵を形ではなく淡い色として透かす
 * - 上の縁に細い光を 1 本だけ入れ、下の縁に薄い影を入れて、アクリルの厚みに見せる
 * - 影は濃く短くし、板にぴったり貼り付いて見せる。広く淡い影だと宙に浮いて見えるため
 */
export const WHITE_GLASS =
  "bg-white/70 bg-linear-to-b from-white/30 to-white/0 backdrop-blur-2xl backdrop-saturate-200 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.95),inset_0_-1.5px_0_0_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.22),0_4px_8px_-3px_rgb(15_23_42/0.22)]";

/**
 * キャンバスのメニュー（右クリックと枠の ▼）の板に当てる。shadcn のメニューの板の白と縁の線を、WHITE_GLASS で上書きする。
 * メニューは板に貼るものではなく、板の上に開くものなので、影だけは広く淡くして浮かせる。
 * 項目は余白を広げて角を丸め、選びかけの項目は薄い灰色で浮かせる。shadcn の色（ほぼ白）はガラスの上で見えないため。
 */
export const WHITE_GLASS_MENU = `${WHITE_GLASS} shadow-[inset_0_1px_0_0_rgb(255_255_255/0.95),0_12px_32px_-8px_rgb(15_23_42/0.28)] rounded-3xl p-2 text-neutral-900 ring-0 [&_[role^=menuitem]]:rounded-2xl [&_[role^=menuitem]]:px-3 [&_[role^=menuitem]]:py-2 [&_[data-highlighted]]:bg-black/8 [&_[data-slot$=separator]]:mx-1 [&_[data-slot$=separator]]:bg-black/8`;

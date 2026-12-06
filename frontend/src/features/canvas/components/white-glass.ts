/**
 * キャンバスの上に浮かべる部品（枚数のボタン・メニュー）の、白いすりガラスの見た目。iOS のメニューに寄せる。
 * 白を厚めに敷き、後ろを強くぼかして彩度を上げ、カードの絵を形ではなく淡い色として透かす。
 * 白が薄いと、カードの暗い絵が透けて黒っぽく見えるため。
 * 上から下へ薄れる白で光の反射を、内側の上の縁の白で厚みを出す。縁に線は引かず、影は薄く広くする。
 */
export const WHITE_GLASS =
  "bg-white/60 bg-linear-to-b from-white/40 to-white/0 backdrop-blur-2xl backdrop-saturate-200 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.9),0_8px_28px_-6px_rgb(0_0_0/0.2)]";

/**
 * キャンバスのメニュー（右クリックと枠の ▼）の板に当てる。shadcn のメニューの板の白と縁の線を、白いガラスで上書きする。
 * 項目は余白を広げて角を丸め、選びかけの項目は薄い灰色で浮かせる。shadcn の色（ほぼ白）はガラスの上で見えないため。
 */
export const WHITE_GLASS_MENU = `${WHITE_GLASS} rounded-3xl p-2 text-neutral-900 ring-0 [&_[role^=menuitem]]:rounded-2xl [&_[role^=menuitem]]:px-3 [&_[role^=menuitem]]:py-2 [&_[data-highlighted]]:bg-black/8 [&_[data-slot$=separator]]:mx-1 [&_[data-slot$=separator]]:bg-black/8`;

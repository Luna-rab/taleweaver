/**
 * キャップを外したサインペンを、ペン先を上にして横から見た絵。トレイに立てて並べる。
 * 色は currentColor で付ける（ペン先・口金の輪・胴）。道具の層なので、ずらさずまっすぐな線で描く。
 * 縦横比は 14:48。トレイから見えるのは上の方だけなので、ペン先と口金で何の道具か分かるようにする。
 */
export function SignPen({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 14 48" className={className}>
      {/* フェルトのペン先。細く、先を丸める */}
      <path d="M5.9 6V2.2a1.1 1.1 0 0 1 2.2 0V6z" fill="currentColor" />
      {/* 口金。ペン先に向かって細くなる、色のない樹脂 */}
      <path
        d="M5.2 6h3.6l2.2 7.5H3z"
        fill="rgb(229 229 229)"
        stroke="rgb(0 0 0 / 0.2)"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      {/* 口金と胴のつなぎ目の輪 */}
      <rect x="2.4" y="13.5" width="9.2" height="2.5" rx="0.6" fill="currentColor" />
      <rect x="2.4" y="13.5" width="9.2" height="2.5" rx="0.6" fill="rgb(0 0 0 / 0.25)" />
      {/* 胴。インクの色にし、左に光の筋を入れて丸い軸に見せる */}
      <rect x="2" y="16" width="10" height="32" rx="1" fill="currentColor" />
      <rect x="3.6" y="17.5" width="1.6" height="30.5" rx="0.8" fill="white" opacity="0.4" />
      <rect x="9.6" y="16" width="1.6" height="32" fill="black" opacity="0.12" />
    </svg>
  );
}

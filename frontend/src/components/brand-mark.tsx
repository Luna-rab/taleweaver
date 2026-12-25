/**
 * ロゴの印。並べた 3 枚のカードを、金の糸が前・後ろ・前の順に縫う。カードの色は currentColor で付ける。
 * 同じ形を public/favicon.svg にも使う。
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      {/* 糸が前を通るカードは、糸の上下にすき間を空けて切る。小さく描いても見えるよう、糸は太くする */}
      <path
        fill="currentColor"
        d="M3 2h3.5a1 1 0 0 1 1 1v5.25H2V3a1 1 0 0 1 1-1zM2 15.75h5.5V21a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1zM17.5 2H21a1 1 0 0 1 1 1v5.25h-5.5V3a1 1 0 0 1 1-1zM16.5 15.75H22V21a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1z"
      />
      <rect x="9.25" y="2" width="5.5" height="20" rx="1" fill="currentColor" />
      <path className="fill-foil" d="M0 9.75h8.25v4.5H0zM15.75 9.75H24v4.5h-8.25z" />
    </svg>
  );
}

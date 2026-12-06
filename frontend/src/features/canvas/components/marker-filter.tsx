/**
 * 線をホワイトボードにマーカーで手描きしたように見せる SVG のフィルター。キャンバスに 1 つだけ置き、
 * 枠や束の目印に MARKER のクラスで当てる。カードやボタンなど、くっきり見せたいものには当てない。
 *
 * - 低い周波数のノイズで線をゆったり揺らし、手でまっすぐ引こうとした線に見せる
 * - わずかにぼかし、インクが板の上で少しにじんだ柔らかい縁にする
 *
 * フィルターは要素を拡大・縮小する前に掛かるので、画面の倍率を変えても揺れ方は同じに見える。
 */
export function MarkerFilter() {
  return (
    <svg aria-hidden className="absolute size-0">
      <defs>
        <filter id="marker">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012"
            numOctaves={2}
            seed={5}
            result="wobble"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="wobble"
            scale={2.5}
            xChannelSelector="R"
            yChannelSelector="G"
            result="drawn"
          />
          <feGaussianBlur in="drawn" stdDeviation={0.4} />
        </filter>
      </defs>
    </svg>
  );
}

/** MarkerFilter を当てるクラス。 */
export const MARKER = "[filter:url(#marker)]";

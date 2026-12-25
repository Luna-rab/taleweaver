import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { canvasDotsStyle } from "@/features/canvas/appearance/canvas-dots";

export function Home() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-9 px-6 py-10">
        <h1 className="text-5xl leading-none font-semibold tracking-[-0.045em] sm:text-8xl">
          Taleweaver
        </h1>
        <Button className="h-10 px-6">{t("home.start")}</Button>
      </div>
      <ThreadedCards />
    </div>
  );
}

/** 糸の後ろに置くカードと、糸の手前に置くカード。x は中心、turn は傾き（度）。 */
const BEHIND = [
  { x: 180, y: 208, turn: -5 },
  { x: 600, y: 196, turn: 2 },
  { x: 1020, y: 206, turn: 5 },
];
const FRONT = [
  { x: 390, y: 218, turn: 3 },
  { x: 810, y: 222, turn: -3 },
];

/** ロゴと同じ、カードを金の糸で縫う絵を、下の端から続く白いボードに描く。 */
function ThreadedCards() {
  return (
    <div
      aria-hidden
      className="light mx-2 h-[44svh] shrink-0 rounded-t-xl bg-canvas"
      style={canvasDotsStyle}
    >
      <svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" className="size-full">
        {BEHIND.map((card) => (
          <CardBack key={card.x} {...card} />
        ))}
        <path
          d="M-600 250C-300 120-60 300 180 214S390 150 600 210 810 290 1020 200 1500 130 1800 240"
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          className="stroke-foil"
        />
        {FRONT.map((card) => (
          <CardBack key={card.x} {...card} />
        ))}
      </svg>
    </div>
  );
}

function CardBack({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${turn})`}
      className="drop-shadow-[0_8px_12px_--alpha(var(--shade)/22%)]"
    >
      <rect x="-90" y="-126" width="180" height="252" rx="10" className="fill-primary" />
      <g fill="none" className="stroke-canvas/25">
        <rect x="-80" y="-116" width="160" height="232" rx="4" />
        {/* 四隅を落とした内側の枠と、中央の菱形 */}
        <path d="M-56-108H56L72-92V92L56 108H-56L-72 92V-92Z" />
        <path d="M0-72 48 0 0 72-48 0ZM0-54 36 0 0 54-36 0ZM0-24 16 0 0 24-16 0Z" />
        <path d="M0-108V-72M0 72V108M-72 0H-48M48 0H72" />
      </g>
    </g>
  );
}

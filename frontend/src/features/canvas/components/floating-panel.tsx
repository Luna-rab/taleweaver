import { cn } from "cn";
import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { SCREEN_CONTROL } from "@/components/screen-control";
import {
  ASIDE_WIDTH,
  asideMaxHeight,
  asideSide,
  DEFAULT_BOX,
  type Edge,
  moveBox,
  PANEL_GAP,
  type PanelBox,
  placeBox,
  resizeBox,
  type Size,
} from "@/features/canvas/appearance/panel-box";
import { useAddCardBox } from "@/features/canvas/use-add-card-panel";

/** パネルの板 1 枚。板のすき間ではキャンバスを押せるよう、板だけがポインターを受ける。 */
const SHEET = `${SCREEN_CONTROL} pointer-events-auto flex flex-col overflow-hidden rounded-xl`;

/** 大きさを変えるときにつかむ所。縁の線をまたいで置く。角は縁より後に置き、重なる所では角をつかませる。 */
const GRIPS: readonly { edges: readonly Edge[]; className: string }[] = [
  { edges: ["top"], className: "inset-x-0 -top-1 h-2 cursor-ns-resize" },
  { edges: ["bottom"], className: "inset-x-0 -bottom-1 h-2 cursor-ns-resize" },
  { edges: ["left"], className: "inset-y-0 -left-1 w-2 cursor-ew-resize" },
  { edges: ["right"], className: "inset-y-0 -right-1 w-2 cursor-ew-resize" },
  { edges: ["top", "left"], className: "-top-1 -left-1 size-4 cursor-nwse-resize" },
  { edges: ["bottom", "right"], className: "-right-1 -bottom-1 size-4 cursor-nwse-resize" },
  { edges: ["top", "right"], className: "-top-1 -right-1 size-4 cursor-nesw-resize" },
  { edges: ["bottom", "left"], className: "-bottom-1 -left-1 size-4 cursor-nesw-resize" },
];

/** 帯の中にあっても、押したときにパネルを動かさないもの。 */
const CONTROLS = 'button, input, [data-slot="input-group"]';

/** 押したところがパネルを動かす帯なら、その帯。 */
const handleOf = (target: EventTarget) =>
  target instanceof Element && target.closest(CONTROLS) === null
    ? target.closest("[data-panel-handle]")
    : null;

/** つかんでからポインターが動いた分から、次の box を決める。 */
type Change = (dx: number, dy: number) => PanelBox;

/**
 * 右のパネルを、キャンバスに浮かせる枠。親（relative の要素）の中で動かしたり大きさを変えたりでき、決めた位置をブラウザに覚える。
 * children の中で data-panel-handle を付けた帯をドラッグすると動き、ダブルクリックすると既定の位置と大きさに戻る。
 * 縁と角をドラッグすると大きさが変わる。aside は、横に開くもう 1 枚の板。
 * ドラッグの途中の位置はこの部品だけが持ち、動くたびに中身を描き直さない。
 */
export function FloatingPanel({
  panel,
  label,
  open,
  aside,
  children,
}: {
  /** 開いている板をすべて囲む要素。 */
  panel: RefObject<HTMLDivElement | null>;
  label: string;
  /** 閉じても中身は消さず、打った言葉やスクロールの位置を残す。 */
  open: boolean;
  aside: ReactNode | null;
  children: ReactNode;
}) {
  const areaElement = useRef<HTMLDivElement>(null);
  const area = useSize(areaElement);
  const { box, setBox, saveBox } = useAddCardBox();
  const drag = useRef<{ pointerId: number; x: number; y: number; change: Change } | null>(null);

  const start = (event: PointerEvent, handle: Element, change: Change) => {
    if (!event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, change };
  };
  /** ドラッグしているポインターの位置から決まる box。ドラッグしていなければ null。 */
  const dragged = (event: PointerEvent) => {
    const now = drag.current;
    if (now?.pointerId !== event.pointerId) return null;
    return now.change(event.clientX - now.x, event.clientY - now.y);
  };

  const placed = placeBox(box, area);
  const side = aside === null ? null : asideSide(placed, area);
  const beside = side === "left" || side === "right" ? ASIDE_WIDTH + PANEL_GAP : 0;

  return (
    <div ref={areaElement} className="pointer-events-none absolute inset-0 z-10">
      <div
        ref={panel}
        role="search"
        aria-label={label}
        // 板の余白を押したときもフォーカスを受け、キャンバスのショートカット（useCanvasShortcuts）を止める
        tabIndex={-1}
        data-blocks-canvas-shortcuts
        inert={!open}
        className={cn(
          "absolute flex items-start outline-none",
          // Tab キーでは検索欄の次に条件へ進むよう、左に開くときも DOM では children を先に置く
          side === "left" && "flex-row-reverse",
          !open && "invisible",
        )}
        style={{
          right: side === "right" ? placed.right - beside : placed.right,
          top: placed.top,
          width: placed.width + beside,
          gap: PANEL_GAP,
        }}
        onPointerDown={(event) => {
          const handle = handleOf(event.target);
          if (handle !== null) start(event, handle, (dx, dy) => moveBox(box, area, dx, dy));
        }}
        onPointerMove={(event) => {
          const next = dragged(event);
          if (next !== null) setBox(next);
        }}
        onPointerUp={(event) => {
          const next = dragged(event);
          if (next === null) return;
          drag.current = null;
          saveBox(next);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={(event) => {
          if (handleOf(event.target) !== null) saveBox(DEFAULT_BOX);
        }}
      >
        <div className="relative min-w-0 flex-1" style={{ height: placed.height }}>
          <div className={cn(SHEET, "size-full")}>{children}</div>
          {GRIPS.map(({ edges, className }) => (
            <div
              key={edges.join()}
              className={cn("pointer-events-auto absolute touch-none", className)}
              onPointerDown={(event) =>
                start(event, event.currentTarget, (dx, dy) => resizeBox(box, area, edges, dx, dy))
              }
            />
          ))}
        </div>
        {aside !== null && (
          <div
            className={cn(SHEET, side === "over" ? "absolute inset-0" : "shrink-0")}
            style={
              side === "over"
                ? undefined
                : { width: ASIDE_WIDTH, maxHeight: asideMaxHeight(placed, area) }
            }
          >
            {aside}
          </div>
        )}
      </div>
    </div>
  );
}

/** 要素の大きさ。最初の 1 回は 0 を返すが、画面に出る前に測って描き直すので、0 で描いたものは見えない。 */
function useSize(element: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measured = element.current!;
    const measure = () => setSize({ width: measured.offsetWidth, height: measured.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(measured);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

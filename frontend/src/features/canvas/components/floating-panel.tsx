import { cn } from "cn";
import { XIcon } from "lucide-react";
import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { SCREEN_CONTROL } from "@/components/screen-control";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_MIN_SIZE,
  type Edge,
  moveBox,
  type PanelBox,
  placeBox,
  resizeBox,
  type Size,
} from "@/features/canvas/appearance/panel-box";
import { PanelAreaContext, usePanelArea, usePanelBox } from "@/features/canvas/use-panel";
import { useMeasured } from "@/lib/use-measured";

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

/** 題名の帯の中の、ボタンを押したか。そのときはパネルを動かさない。 */
const onButton = (target: EventTarget) =>
  target instanceof Element && target.closest("button") !== null;

const sizeOf = (element: HTMLElement): Size => ({
  width: element.offsetWidth,
  height: element.offsetHeight,
});

/** つかんでからポインターが動いた分から、次の box を決める。 */
type Change = (dx: number, dy: number) => PanelBox;

/** FloatingPanel を動かせる範囲。中のパネルの重なり順を持つ。キャンバスも、パネルの後ろに来るようこの中に置く。 */
export function FloatingPanelArea({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  const size = useMeasured(element, sizeOf, { width: 0, height: 0 });
  const [order, setOrder] = useState<readonly string[]>([]);
  const raise = (id: string) =>
    setOrder((now) => (now.at(-1) === id ? now : [...now.filter((other) => other !== id), id]));
  return (
    <div ref={element} className={cn("relative overflow-hidden", className)}>
      <PanelAreaContext value={{ size, order, raise }}>{children}</PanelAreaContext>
    </div>
  );
}

/**
 * ボードの上に浮かぶパネル。FloatingPanelArea の中で動かしたり大きさを変えたりでき、決めた位置をブラウザに覚える。
 * 題名の帯をドラッグすると動き、ダブルクリックすると defaultBox に戻る。縁と角をドラッグすると大きさが変わる。
 * 開いたとき、押したとき、中にフォーカスが移ったときに、ほかのパネルの手前に出る。
 * ドラッグの途中の位置はこの部品だけが持ち、動くたびに中身を描き直さない。
 * 開いている間だけ置く。閉じても残したい中身の状態は、このパネルの外に持つ。
 *
 * React Flow の中には入れない。キャンバスを替えると作り直されて中身の状態が消え、パネルの上でのドラッグやホイール、
 * キーもキャンバスの操作として届くため。
 */
export function FloatingPanel({
  id,
  label,
  role = "region",
  defaultBox,
  minSize = DEFAULT_MIN_SIZE,
  panel,
  closeLabel,
  onClose,
  children,
}: {
  /** パネルごとに違う名前。位置をブラウザに覚えるときのキーにもなる。 */
  id: string;
  /** 帯に出す題名。読み上げる名前にもなる。 */
  label: string;
  role?: "region" | "search";
  defaultBox: PanelBox;
  minSize?: Size;
  panel: RefObject<HTMLDivElement | null>;
  /** 閉じるボタンの読み上げる名前。 */
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { size, order, raise } = usePanelArea();
  const { box, setBox, saveBox } = usePanelBox(id, defaultBox);
  const drag = useRef<{ pointerId: number; x: number; y: number; change: Change } | null>(null);
  const limits = { area: size, minSize };

  useEffect(() => {
    raise(id);
  }, [id, raise]);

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

  const placed = placeBox(box, limits);

  return (
    <div
      ref={panel}
      role={role}
      aria-label={label}
      // 余白を押したときもフォーカスを受け、キャンバスのショートカット（useCanvasShortcuts）を止める
      tabIndex={-1}
      data-floating-panel
      className="absolute outline-none"
      // 開くボタン（SCREEN_OPENER の z-10）より手前に重ねる
      style={{ ...placed, zIndex: 11 + order.indexOf(id) }}
      onFocusCapture={() => raise(id)}
      // スクロールバーは押したイベントを親へ伝えないので、捕捉で受ける
      onPointerDownCapture={(event) => {
        raise(id);
        const root = event.currentTarget;
        // 選択肢の一覧など body に描くものを押しても、React はここに伝える。フォーカスを奪うと一覧が閉じるので外す
        if (!(event.target instanceof Node && root.contains(event.target))) return;
        // スクロールバーはフォーカスを取らないので、押してもフォーカスがパネルの外から動かなければ移す。
        // 動いていれば、押して開いたメニュー（body に描く）に移ったものなので奪わない。
        // ブラウザがフォーカスを移すのは pointerdown の後なので待つ
        const before = document.activeElement;
        if (root.contains(before)) return;
        setTimeout(() => {
          if (document.activeElement === before) root.focus({ preventScroll: true });
        });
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
    >
      {/* 中身の地が明るく、白いボードに紛れやすいので、影をほかの道具より濃くし、縁は内側の白い線の代わりに外側の暗い線で描く */}
      <div
        className={cn(
          SCREEN_CONTROL,
          "flex size-full flex-col overflow-hidden rounded-xl inset-ring-0 inset-shadow-none shadow-[0_0_0_1px_--alpha(var(--shade)/16%),0_2px_4px_--alpha(var(--shade)/14%),0_12px_32px_-6px_--alpha(var(--shade)/34%)]",
        )}
      >
        {/* 閉じるボタンは、検索欄の × など中身を消すボタンと取り違えないよう、中身ではなくこの帯に置く */}
        <div
          className="group/handle relative flex h-9 shrink-0 cursor-grab touch-none items-center gap-1 pr-1.5 pl-3 select-none active:cursor-grabbing"
          onPointerDown={(event) => {
            if (onButton(event.target)) return;
            start(event, event.currentTarget, (dx, dy) => moveBox(box, limits, dx, dy));
          }}
          onDoubleClick={(event) => {
            if (!onButton(event.target)) saveBox(defaultBox);
          }}
        >
          <h2 className="flex-1 truncate text-[13px] font-medium text-foreground">{label}</h2>
          {/* つかめることを示すつまみ */}
          <div
            aria-hidden
            className="absolute left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-foreground/20 transition-colors group-hover/handle:bg-foreground/40"
          />
          <Button variant="ghost" size="icon-xs" aria-label={closeLabel} onClick={onClose}>
            <XIcon className="size-4" />
          </Button>
        </div>
        {/* 地に合わせた縁やすき間を描く部品が使えるよう、地の色は --background ごと替える */}
        <div className="light flex min-h-0 flex-1 flex-col bg-background text-foreground [--background:var(--panel)]">
          {children}
        </div>
      </div>
      {GRIPS.map(({ edges, className }) => (
        <div
          key={edges.join()}
          className={cn("absolute touch-none", className)}
          onPointerDown={(event) =>
            start(event, event.currentTarget, (dx, dy) => resizeBox(box, limits, edges, dx, dy))
          }
        />
      ))}
    </div>
  );
}

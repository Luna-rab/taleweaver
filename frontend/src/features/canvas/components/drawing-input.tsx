import { useKeyPress, useOptionsStore, useViewport, ViewportPortal } from "@xyflow/react";
import { cn } from "cn";
import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { inkColors } from "@/features/canvas/appearance/colors";
import { strokeHalo, strokePath } from "@/features/canvas/appearance/stroke-path";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Drawing } from "@/features/canvas/domain/canvas/canvas";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { Position } from "@/features/canvas/domain/position";
import type { StrokePoint } from "@/features/canvas/domain/raw/raw-canvas";
import { erases, type InputPoint } from "@/features/canvas/domain/stroke";
import { useFlowPoint } from "@/features/canvas/use-flow-point";

/** 消しゴムの半径（画面の上の px）。拡大しても縮小しても、画面の上で同じ大きさで消す。 */
const ERASER_RADIUS = 8;

/** 押したところが操作の部品なら、描き始めない。キャンバスの上のボタン（枠の名前など）を押せるようにするため。 */
const CONTROLS = "button, input, textarea, [role=menu], .react-flow__controls, .react-flow__panel";

/**
 * ペンと消しゴムの入力。左ボタンで押したところから、離すまでを 1 本の線（消しゴムなら 1 回の消す操作）にする。
 * 中ボタンのドラッグ・ホイール・ピンチは React Flow の画面の移動に任せるので、上に覆いを置かず、キャンバスを
 * 囲む要素（pane）でマウスを受ける。
 *
 * 描いている途中の点は、この部品の中にだけ持ち、離したときに 1 回だけ書く。動くたびに書くと、点ごとに元に戻す操作が
 * 1 つ増え、ほかの人にも点ごとに届くため。ReactFlow の子に置く。
 */
export function DrawingInput({
  pane,
  tool,
  ink,
  width,
  drawings,
  locked,
  haloZIndex,
  onStroke,
  onErasing,
  onErase,
}: {
  pane: RefObject<HTMLElement | null>;
  tool: "pen" | "eraser";
  ink: InkColor;
  width: number;
  drawings: readonly Drawing[];
  locked: ReadonlySet<CanvasObjectId>;
  /** 線の白い縁を描く高さ（useObjectFlowNodes）。 */
  haloZIndex: number;
  onStroke: (points: readonly InputPoint[]) => void;
  /** 消しゴムでなぞっている途中の、消える線。薄く描いて見せる。 */
  onErasing: (ids: readonly CanvasObjectId[]) => void;
  onErase: (ids: readonly CanvasObjectId[]) => void;
}) {
  const flowPoint = useFlowPoint();
  // React Flow がノードを並べる要素
  const nodeLayer = useOptionsStore((s) => s.domNode?.querySelector(".react-flow__nodes"));
  const { zoom } = useViewport();
  const spacePressed = useKeyPress("Space");
  const [drawing, setDrawing] = useState<readonly InputPoint[]>([]);
  // pointermove のたびに描き直さないよう、点は ref に溜め、描く間隔（requestAnimationFrame）ごとに見せる
  const points = useRef<readonly InputPoint[]>([]);
  const frame = useRef<number | null>(null);
  // 押している間の、前に届いた位置。押していなければ null
  const last = useRef<Position | null>(null);
  const erasing = useRef<ReadonlySet<CanvasObjectId>>(new Set());

  const toPoint = (event: PointerEvent): InputPoint => {
    const at = flowPoint(event);
    // マウスと指は強さを測れない（マウスは押している間 0.5 が届く）ので、ペンのときだけ持つ
    return event.pointerType === "pen" ? { ...at, pressure: event.pressure } : at;
  };
  const show = () => {
    frame.current = null;
    setDrawing(points.current);
  };
  const eraseAlong = (from: Position, to: Position) => {
    const hit = drawings.filter(
      (d) =>
        d.kind === "stroke" &&
        !erasing.current.has(d.id) &&
        !locked.has(d.id) &&
        erases(d, from, to, ERASER_RADIUS / zoom),
    );
    if (hit.length === 0) return;
    erasing.current = new Set([...erasing.current, ...hit.map((d) => d.id)]);
    onErasing([...erasing.current]);
  };

  /** 描いている途中の線と、消しかけの線を、書かずに捨てる。 */
  const cancel = () => {
    last.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    points.current = [];
    setDrawing([]);
    erasing.current = new Set();
    onErasing([]);
  };

  const onDown = useEffectEvent((event: PointerEvent) => {
    // 2 本目の指が触れたら、ピンチで拡大と縮小をしているので、1 本目の指で描き始めた線を捨てる
    if (!event.isPrimary) {
      if (last.current !== null) cancel();
      return;
    }
    // Space を押しながらのドラッグは、ほかの道具と同じく画面を動かすのに使う
    if (event.button !== 0 || spacePressed) return;
    if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return;
    event.preventDefault();
    // 合成したペンの入力（テスト）では、捕まえられないことがある。捕まえなくても、要素の上では描ける
    try {
      pane.current?.setPointerCapture(event.pointerId);
    } catch {
      // 捕まえられなくても描き続ける
    }
    const point = toPoint(event);
    last.current = point;
    if (tool === "pen") {
      points.current = [point];
      show();
    } else eraseAlong(point, point);
  });
  const onMove = useEffectEvent((event: PointerEvent) => {
    const from = last.current;
    if (from === null || !event.isPrimary) return;
    // マウスより細かく届いた点も拾い、速く描いた線を角張らせない
    const coalesced = event.getCoalescedEvents?.() ?? [];
    const moved = (coalesced.length > 0 ? coalesced : [event]).map(toPoint);
    last.current = moved.at(-1)!;
    if (tool === "pen") {
      points.current = [...points.current, ...moved];
      frame.current ??= requestAnimationFrame(show);
    } else {
      // 届いた点を順に結び、その道のりで消す
      const path = [from, ...moved];
      path.slice(1).forEach((to, i) => eraseAlong(path[i]!, to));
    }
  });
  const onUp = useEffectEvent((event: PointerEvent) => {
    if (last.current === null || !event.isPrimary) return;
    if (tool === "pen") onStroke(points.current);
    else onErase([...erasing.current]);
    cancel();
  });

  // 押している途中に道具を持ち替えて外れたら（Escape など）、消しかけの線を薄いまま残さない
  const abandon = useEffectEvent(cancel);
  useEffect(() => () => abandon(), []);

  useEffect(() => {
    const element = pane.current;
    if (element === null) return;
    const down = (event: PointerEvent) => onDown(event);
    const move = (event: PointerEvent) => onMove(event);
    const up = (event: PointerEvent) => onUp(event);
    // 指 1 本のドラッグは、React Flow が panOnDrag に関わらず画面を動かすので、React Flow に届く前に止める。
    // 2 本指のピンチは止めず、拡大と縮小に使う。止めるのはタッチのイベントだけで、描くのに使う pointer のイベントは届く
    const holdTouch = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return;
      event.stopPropagation();
    };
    element.addEventListener("touchstart", holdTouch, { capture: true });
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    return () => {
      element.removeEventListener("touchstart", holdTouch, { capture: true });
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
    };
  }, [pane]);

  if (drawing.length === 0) return null;
  const d = strokePath(
    drawing.map((p): StrokePoint =>
      p.pressure === undefined ? [p.x, p.y] : [p.x, p.y, p.pressure],
    ),
    width,
  );
  return (
    <>
      {/* 縁は、置いた線の縁と同じ高さに描く。ViewportPortal はノードの層より上にあり、置いた線を縁が切ってしまう */}
      {nodeLayer != null &&
        createPortal(
          <svg
            className="pointer-events-none absolute overflow-visible"
            style={{ zIndex: haloZIndex }}
          >
            <path d={d} className={strokeHalo} />
          </svg>,
          nodeLayer,
        )}
      <ViewportPortal>
        <svg className={cn("pointer-events-none absolute overflow-visible", inkColors[ink])}>
          <path d={d} fill="currentColor" />
        </svg>
      </ViewportPortal>
    </>
  );
}

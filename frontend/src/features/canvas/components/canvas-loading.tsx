import { Loading } from "@/components/loading";
import { canvasDotsStyle } from "@/features/canvas/appearance/canvas-dots";

/**
 * キャンバスを描けるようになるまでの表示。ボードを読む間と、collab につないでカードを読み終えるまでの間に出す。
 * キャンバスと同じ点の背景に、読み込み中であることを中央に出す。続けて出しても、替わったように見えないよう同じ形にする。
 */
export function CanvasLoading() {
  return (
    <div className="grid size-full place-items-center" style={canvasDotsStyle}>
      <Loading className="rounded-full bg-background px-4 py-1.5 shadow-sm ring-1 ring-foreground/10" />
    </div>
  );
}

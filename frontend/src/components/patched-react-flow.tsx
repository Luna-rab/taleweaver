import {
  type Edge,
  type Node,
  ReactFlow,
  type ReactFlowProps,
  useReactFlowStoreApi,
} from "@xyflow/react";
import { useRef } from "react";

/**
 * React Flow の不具合を直した ReactFlow。props は ReactFlow と同じ。ReactFlowProvider の中に置く。
 *
 * 直すもの: selectionOnDrag を付けていると、何もないところを指で押しても、選択が外れず、onPaneClick も呼ばれない。
 * React Flow は selectionOnDrag の間、click ではなく pointerdown と pointerup からクリックを組み立てるが、
 * 指の pointerdown では何もせずに抜けるため（@xyflow/react の container/Pane の onPointerDownCapture）。
 * 12.12.0 から 13.1.0 までにある。
 *
 * 使う側は PatchedReactFlow as ReactFlow で import する。React Flow が直したら、このファイルを消し、
 * import を @xyflow/react の ReactFlow に戻す。
 */
export function PatchedReactFlow<N extends Node = Node, E extends Edge = Edge>({
  onPointerDown,
  onClick,
  ...props
}: ReactFlowProps<N, E>) {
  const { optionsStore } = useReactFlowStoreApi();
  // React Flow がクリックを取りこぼす押し方で、押し始めたか。click の時点では決めない。押してから click が届くまでに、
  // 使う側が selectionOnDrag を切り替えることがあるため
  const missed = useRef(false);
  return (
    <ReactFlow<N, E>
      {...props}
      onPointerDown={(event) => {
        missed.current =
          event.pointerType === "touch" &&
          // selection は、ドラッグで囲んで選べる間、React Flow が地に付けるクラス
          (event.target as Element).matches(".react-flow__pane.selection") &&
          optionsStore.getState().elementsSelectable &&
          // false なら、React Flow は指でも囲んで選ばせ、クリックも取りこぼさない
          props.panOnDrag !== false;
        onPointerDown?.(event);
      }}
      // 指で画面を動かしたときは click が届かないので、選択は残る
      onClick={(event) => {
        if (missed.current) {
          // React Flow が地のクリックで行うことと、その順にそろえる
          props.onPaneClick?.(event);
          optionsStore.getState().resetSelectedElements();
          optionsStore.setState({ nodesSelectionActive: false });
        }
        onClick?.(event);
      }}
    />
  );
}

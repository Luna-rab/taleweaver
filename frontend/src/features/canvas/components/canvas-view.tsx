import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import { useRef, useState } from "react";

import "@xyflow/react/dist/style.css";

import { Button } from "@/components/ui/button";
import type { BoardId } from "@/domain/value-objects/board-id";
import type { CardId } from "@/domain/value-objects/card-id";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { CardPicker } from "@/features/canvas/components/card-picker";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasObject } from "@/features/canvas/domain/model";
import { useCanvas } from "@/features/canvas/use-canvas";
import { useObjectFlowNodes } from "@/features/canvas/use-object-flow-nodes";

/** オブジェクトの kind ごとに描くコンポーネント。 */
const nodeTypes = { card: CardNode } satisfies Record<CanvasObject["kind"], unknown>;

/**
 * 続けて置いたカードを、これだけずつ右下にずらす。同じ位置に重ねると、2 枚目から置いたことが見えない。
 * STAGGER_STEPS 枚ごとに元の位置に戻る。
 */
const STAGGER = 24;
const STAGGER_STEPS = 8;

/** ボードの中身を表示し、動かしたオブジェクトを collab に書く。ボードを替えるときは、呼ぶ側が key に boardId を渡す。 */
export function CanvasView({ boardId }: { boardId: BoardId }) {
  const opened = useCanvas(boardId);
  if (opened === null) return <p className="p-6 text-muted-foreground">つないでいます…</p>;
  return (
    // 検索のパネルは React Flow の外に置くので、見えている範囲を読めるよう Provider を外側に置く
    <ReactFlowProvider>
      <Flow {...opened} />
    </ReactFlowProvider>
  );
}

function Flow({ canvas, add, move }: NonNullable<ReturnType<typeof useCanvas>>) {
  const { nodes, onNodesChange } = useObjectFlowNodes(canvas, move);
  const { screenToFlowPosition } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const [searching, setSearching] = useState(false);

  /** 見えている範囲の中央に、カードの中心が来るように置く。 */
  const placeCard = (cardId: CardId) => {
    const rect = pane.current!.getBoundingClientRect();
    const center = screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    const shift = (canvas.objects.length % STAGGER_STEPS) * STAGGER;
    add([
      {
        id: CanvasObjectId(crypto.randomUUID()),
        kind: "card",
        cardId,
        position: {
          x: center.x - CARD_WIDTH / 2 + shift,
          y: center.y - CARD_HEIGHT / 2 + shift,
        },
      },
    ]);
  };

  return (
    <div className="flex size-full">
      <div ref={pane} className="relative flex-1">
        <ReactFlow
          nodes={nodes}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          // オブジェクトを取り除くコマンドはまだない
          deleteKeyCode={null}
          fitView
        >
          <Background />
          <Controls />
          <Panel position="top-left">
            <Button
              variant={searching ? "secondary" : "default"}
              onClick={() => setSearching(!searching)}
            >
              {searching ? "追加を閉じる" : "カードを追加"}
            </Button>
          </Panel>
        </ReactFlow>
      </div>
      {searching && (
        <aside className="w-80 border-l">
          <CardPicker onSelect={placeCard} />
        </aside>
      )}
    </div>
  );
}

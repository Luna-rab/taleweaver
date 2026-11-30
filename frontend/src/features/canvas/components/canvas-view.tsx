import { Background, Controls, Panel, ReactFlow } from "@xyflow/react";
import { Suspense } from "react";

import "@xyflow/react/dist/style.css";

import { Button } from "@/components/ui/button";
import type { BoardId } from "@/domain/value-objects/board-id";
import type { CardId } from "@/domain/value-objects/card-id";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasObject, CardObject } from "@/features/canvas/domain/model";
import { useCanvas } from "@/features/canvas/use-canvas";
import { useObjectFlowNodes } from "@/features/canvas/use-object-flow-nodes";
import { useCards } from "@/features/catalog/use-card";

/** オブジェクトの kind ごとに描くコンポーネント。 */
const nodeTypes = { card: CardNode } satisfies Record<CanvasObject["kind"], unknown>;

/** カードを探して置く画面ができるまで、空のキャンバスにはカタログの先頭のカードを置けるようにする。 */
const SAMPLE = { limit: 8, offset: 0 };
const COLUMNS = 4;
const GAP = 40;

/** カードを左上から COLUMNS 枚ずつ並べる。 */
function inGrid(cardIds: readonly CardId[]): CardObject[] {
  return cardIds.map((cardId, i) => ({
    id: CanvasObjectId(crypto.randomUUID()),
    kind: "card",
    cardId,
    position: {
      x: (i % COLUMNS) * (CARD_WIDTH + GAP),
      y: Math.floor(i / COLUMNS) * (CARD_HEIGHT + GAP),
    },
  }));
}

/** ボードの中身を表示し、動かしたオブジェクトを collab に書く。ボードを替えるときは、呼ぶ側が key に boardId を渡す。 */
export function CanvasView({ boardId }: { boardId: BoardId }) {
  const opened = useCanvas(boardId);
  if (opened === null) return <p className="p-6 text-muted-foreground">つないでいます…</p>;
  return <Flow {...opened} />;
}

function Flow({ canvas, add, move }: NonNullable<ReturnType<typeof useCanvas>>) {
  const { nodes, onNodesChange } = useObjectFlowNodes(canvas, move);

  return (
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
      {canvas.objects.length === 0 && (
        <Panel position="top-center">
          <Suspense fallback={null}>
            <PlaceSample add={add} />
          </Suspense>
        </Panel>
      )}
    </ReactFlow>
  );
}

function PlaceSample({ add }: { add: (items: readonly CanvasObject[]) => void }) {
  const cards = useCards(SAMPLE);
  return (
    <Button onClick={() => add(inGrid(cards.items.map((card) => card.id)))}>
      カタログの先頭 {SAMPLE.limit} 枚を置く
    </Button>
  );
}

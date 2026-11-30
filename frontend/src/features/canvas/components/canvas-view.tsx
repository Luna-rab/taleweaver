import { Background, Controls, Panel, ReactFlow } from "@xyflow/react";
import { Suspense } from "react";

import "@xyflow/react/dist/style.css";

import { Button } from "@/components/ui/button";
import type { Placement } from "@/features/canvas/canvas";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { useCanvas } from "@/features/canvas/use-canvas";
import { useCardFlowNodes } from "@/features/canvas/use-card-flow-nodes";
import { useCards } from "@/features/catalog/use-card";

const nodeTypes = { card: CardNode };

/** カードを探して置く画面ができるまで、空のキャンバスにはカタログの先頭のカードを置けるようにする。 */
const SAMPLE = { limit: 8, offset: 0 };
const COLUMNS = 4;
const GAP = 40;

/** カードを左上から COLUMNS 枚ずつ並べる。 */
function inGrid(cardIds: readonly string[]): Placement[] {
  return cardIds.map((cardId, i) => ({
    id: crypto.randomUUID(),
    cardId,
    position: {
      x: (i % COLUMNS) * (CARD_WIDTH + GAP),
      y: Math.floor(i / COLUMNS) * (CARD_HEIGHT + GAP),
    },
  }));
}

/** ボードの中身を表示し、動かしたカードを collab に書く。ボードを替えるときは、呼ぶ側が key に boardId を渡す。 */
export function CanvasView({ boardId }: { boardId: string }) {
  const opened = useCanvas(boardId);
  if (opened === null) return <p className="p-6 text-muted-foreground">つないでいます…</p>;
  return <Flow {...opened} />;
}

function Flow({ canvas, place, moveCard }: NonNullable<ReturnType<typeof useCanvas>>) {
  const { nodes, onNodesChange } = useCardFlowNodes(canvas, moveCard);

  return (
    <ReactFlow
      nodes={nodes}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      // カードを取り除くコマンドはまだない
      deleteKeyCode={null}
      fitView
    >
      <Background />
      <Controls />
      {canvas.placements.length === 0 && (
        <Panel position="top-center">
          <Suspense fallback={null}>
            <PlaceSample place={place} />
          </Suspense>
        </Panel>
      )}
    </ReactFlow>
  );
}

function PlaceSample({ place }: { place: (items: readonly Placement[]) => void }) {
  const cards = useCards(SAMPLE);
  return (
    <Button onClick={() => place(inGrid(cards.items.map((card) => card.id)))}>
      カタログの先頭 {SAMPLE.limit} 枚を置く
    </Button>
  );
}

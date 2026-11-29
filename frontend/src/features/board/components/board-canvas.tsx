import { Background, Controls, ReactFlow } from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/board/components/card-node";
import type { Board } from "@/features/board/domain/board";
import { useBoard } from "@/features/board/use-board";
import { useCardFlowNodes } from "@/features/board/use-card-flow-nodes";

const nodeTypes = { card: CardNode };

const COLUMNS = 4;
const GAP = 40;

/** カードを左上から COLUMNS 枚ずつ並べたボード。 */
function boardInGrid(cardIds: readonly string[]): Board {
  return {
    placements: cardIds.map((cardId, i) => ({
      id: crypto.randomUUID(),
      cardId,
      position: {
        x: (i % COLUMNS) * (CARD_WIDTH + GAP),
        y: Math.floor(i / COLUMNS) * (CARD_HEIGHT + GAP),
      },
    })),
  };
}

export function BoardCanvas({ cardIds }: { cardIds: readonly string[] }) {
  const { board, moveCard } = useBoard(() => boardInGrid(cardIds));
  const { nodes, onNodesChange } = useCardFlowNodes(board, moveCard);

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
    </ReactFlow>
  );
}

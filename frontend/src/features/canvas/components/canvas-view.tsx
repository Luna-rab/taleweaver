import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
} from "@xyflow/react";
import { useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import "@xyflow/react/dist/style.css";

import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { BoardId } from "@/domain/value-objects/board-id";
import type { CardId } from "@/domain/value-objects/card-id";
import { AddCardDialog } from "@/features/canvas/components/add-card-dialog";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { ObjectMenu } from "@/features/canvas/components/object-menu";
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
    // カードを置く位置を決める Flow が、ReactFlow の外で見えている範囲を読めるよう Provider を外側に置く
    <ReactFlowProvider>
      <Flow {...opened} />
    </ReactFlowProvider>
  );
}

function Flow({
  canvas,
  add,
  move,
  remove,
  undo,
  redo,
}: NonNullable<ReturnType<typeof useCanvas>>) {
  const { nodes, onNodesChange, selectAll, selectOnly, selected } = useObjectFlowNodes(
    canvas,
    move,
  );
  const removeObjects = (objects: readonly CanvasObject[]) => remove(objects.map((o) => o.id));
  const { screenToFlowPosition } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // 右クリックがカードか選んだものの囲みに当たったか。React Flow のハンドラーで立て、メニューを開くかを決めたら下ろす
  const pointedAtObject = useRef(false);
  // mod は Mac では ⌘、それ以外では Ctrl。文字を打つ欄では動かず、欄の文字を選ぶ既定の動きに任せる
  useHotkeys("mod+a", selectAll, { preventDefault: true });
  useHotkeys("mod+z", undo, { preventDefault: true });
  useHotkeys("mod+shift+z", redo, { preventDefault: true });
  // Mac のキーボードの delete キーは Backspace として届く
  useHotkeys("delete, backspace", () => removeObjects(selected), { preventDefault: true });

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
    <ContextMenu
      open={menuOpen}
      onOpenChange={(open) => {
        // 右クリックしたのがカードか選んだものの囲みのときだけ開く。何もないところやボタンの上では開かない
        if (!open || pointedAtObject.current) setMenuOpen(open);
        pointedAtObject.current = false;
      }}
    >
      <ContextMenuTrigger ref={pane} className="relative size-full">
        <ReactFlow
          nodes={nodes}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          // カードの右クリックは、ContextMenuTrigger より先に届く
          onNodeContextMenu={(_, node) => {
            pointedAtObject.current = true;
            // 選んでいないカードを右クリックしたら、そのカードだけを選び直してメニューの対象にする
            if (!node.selected) selectOnly(node.id);
          }}
          onSelectionContextMenu={() => {
            pointedAtObject.current = true;
          }}
          // 消すキーは useHotkeys で受け、ほかのショートカットと同じく文字を打つ欄では動かさない
          deleteKeyCode={null}
          // 左ボタンのドラッグで囲んで選び、画面は Space を押しながらのドラッグ・中ボタンのドラッグ・スクロールで動かす。
          // 拡大と縮小は Ctrl＋ホイールかピンチ。Shift＋ホイールは横に動かす（React Flow が Mac 以外で読み替える）
          selectionOnDrag
          panOnDrag={[1]}
          panOnScroll
          // カードは重ねて置くので、囲みに少しでもかかったカードを選ぶ
          selectionMode={SelectionMode.Partial}
          multiSelectionKeyCode="Shift"
          className="[&_.react-flow\_\_selection]:border [&_.react-flow\_\_selection]:border-primary/60 [&_.react-flow\_\_selection]:bg-primary/5"
          fitView
        >
          <Background />
          <Controls />
          {/* 右下の隅は React Flow の帰属表示が使うので、その上に置く */}
          <Panel position="bottom-right" className="mr-8! mb-8!">
            <AddCardDialog onSelect={placeCard} />
          </Panel>
        </ReactFlow>
      </ContextMenuTrigger>
      <ObjectMenu objects={selected} onRemove={removeObjects} />
    </ContextMenu>
  );
}

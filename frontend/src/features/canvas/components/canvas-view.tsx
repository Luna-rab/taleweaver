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
import { readClipboardObjects, toClipboardText } from "@/features/canvas/clipboard";
import { AddCardDialog } from "@/features/canvas/components/add-card-dialog";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { ObjectMenu } from "@/features/canvas/components/object-menu";
import { PaneMenu } from "@/features/canvas/components/pane-menu";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasObject, Position } from "@/features/canvas/domain/model";
import type { ObjectFields } from "@/features/canvas/object-fields";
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

/** 右クリックが当たったもの。選んだオブジェクトか、何もないところ（右クリックした位置を持つ）。 */
type MenuTarget = { readonly kind: "object" } | { readonly kind: "pane"; readonly at: Position };

/** 貼り付けたものを、コピーした元からこれだけずつ右下にずらす。元と重なると、貼り付けたことが見えない。 */
const PASTE_SHIFT = 24;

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
  const { nodes, onNodesChange, selectAll, select, selected } = useObjectFlowNodes(canvas, move);
  const removeObjects = (objects: readonly CanvasObject[]) => remove(objects.map((o) => o.id));
  // コピーしてから貼り付けた回数。貼り付けるたびに少しずつずらし、前に貼り付けたものと重ならないようにする
  const [pasteCount, setPasteCount] = useState(0);

  const copyObjects = (objects: readonly CanvasObject[]) => {
    void navigator.clipboard.writeText(toClipboardText(objects));
    setPasteCount(0);
  };

  /** 貼り付けたものを、新しい id で、位置を to で動かして足し、それだけを選ぶ。 */
  const pasteObjects = (objects: readonly ObjectFields[], to: (from: Position) => Position) => {
    const pasted = objects.map((o) => ({
      ...o,
      id: CanvasObjectId(crypto.randomUUID()),
      position: to(o.position),
    }));
    add(pasted);
    select(pasted);
  };

  /** キーで貼り付けたときは、コピーした元から右下にずらす。 */
  const pasteShifted = async () => {
    const shift = (pasteCount + 1) * PASTE_SHIFT;
    const objects = await readClipboardObjects();
    if (objects.length === 0) return;
    pasteObjects(objects, (p) => ({ x: p.x + shift, y: p.y + shift }));
    setPasteCount((n) => n + 1);
  };

  /** メニューから貼り付けたときは、貼り付けるものの左上を右クリックした位置に合わせる。 */
  const pasteAt = async (at: Position) => {
    const objects = await readClipboardObjects();
    if (objects.length === 0) return;
    const left = Math.min(...objects.map((o) => o.position.x));
    const top = Math.min(...objects.map((o) => o.position.y));
    pasteObjects(objects, (p) => ({ x: p.x - left + at.x, y: p.y - top + at.y }));
  };

  const { screenToFlowPosition } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // 開いているメニューの対象。閉じても残し、閉じる間の動きのあいだ中身が消えないようにする
  const [menuTarget, setMenuTarget] = useState<MenuTarget>({ kind: "object" });
  // 右クリックが何に当たったか。React Flow のハンドラーで入れ、メニューを開くかを決めたら空にする
  const pointedAt = useRef<MenuTarget | null>(null);
  // mod は Mac では ⌘、それ以外では Ctrl。文字を打つ欄では動かず、欄の文字を選ぶ既定の動きに任せる
  useHotkeys("mod+a", selectAll, { preventDefault: true });
  useHotkeys("mod+z", undo, { preventDefault: true });
  useHotkeys("mod+shift+z", redo, { preventDefault: true });
  // Mac のキーボードの delete キーは Backspace として届く
  useHotkeys("delete, backspace", () => removeObjects(selected), { preventDefault: true });
  // 何も選んでいないときは、ページの文字のコピーに任せる
  useHotkeys("mod+c", () => copyObjects(selected), {
    enabled: selected.length > 0,
    preventDefault: true,
  });
  useHotkeys("mod+v", () => void pasteShifted(), { preventDefault: true });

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
        // React Flow のハンドラーが受けた右クリックのときだけ開く。ボタンや操作の部品の上では開かない
        if (!open) setMenuOpen(false);
        else if (pointedAt.current !== null) {
          setMenuTarget(pointedAt.current);
          setMenuOpen(true);
        }
        pointedAt.current = null;
      }}
    >
      <ContextMenuTrigger ref={pane} className="relative size-full">
        <ReactFlow
          nodes={nodes}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          // React Flow の右クリックのハンドラーは、ContextMenuTrigger より先に届く
          onNodeContextMenu={(_, node) => {
            pointedAt.current = { kind: "object" };
            // 選んでいないカードを右クリックしたら、そのカードだけを選び直してメニューの対象にする
            if (!node.selected) select([node.data]);
          }}
          onSelectionContextMenu={() => {
            pointedAt.current = { kind: "object" };
          }}
          onPaneContextMenu={(event) => {
            pointedAt.current = {
              kind: "pane",
              at: screenToFlowPosition({ x: event.clientX, y: event.clientY }),
            };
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
      {/* 右クリックが当たったものに合わせたメニューの中身 */}
      {(() => {
        switch (menuTarget.kind) {
          case "object":
            return <ObjectMenu objects={selected} onCopy={copyObjects} onRemove={removeObjects} />;
          case "pane":
            return <PaneMenu onPaste={() => void pasteAt(menuTarget.at)} />;
        }
      })()}
    </ContextMenu>
  );
}

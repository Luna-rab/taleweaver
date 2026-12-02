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
import {
  alignTopLeft,
  readClipboardObjects,
  shiftObjects,
  writeClipboardObjects,
} from "@/features/canvas/clipboard";
import { AddCardDialog } from "@/features/canvas/components/add-card-dialog";
import { CARD_HEIGHT, CARD_WIDTH, CardNode } from "@/features/canvas/components/card-node";
import { ObjectMenu } from "@/features/canvas/components/object-menu";
import { PaneMenu } from "@/features/canvas/components/pane-menu";
import { newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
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
  const { nodes, onNodesChange, select, selected } = useObjectFlowNodes(canvas, move);
  const removeObjects = (objects: readonly CanvasObject[]) => remove(objects.map((o) => o.id));
  // コピーしてから貼り付けた回数。貼り付けるたびに少しずつずらし、前に貼り付けたものと重ならないようにする
  const [pasteCount, setPasteCount] = useState(0);

  const copyObjects = (objects: readonly CanvasObject[]) => {
    void writeClipboardObjects(objects);
    setPasteCount(0);
  };

  /**
   * クリップボードのオブジェクトを place で置き直し、新しい id で足して、それだけを選ぶ。
   * 貼り付けるものがなければ何もせず false を返す。
   */
  const paste = async (place: (objects: readonly ObjectFields[]) => readonly ObjectFields[]) => {
    const objects = await readClipboardObjects();
    if (objects.length === 0) return false;
    const pasted = place(objects).map((o) => ({ ...o, id: newCanvasObjectId() }));
    add(pasted);
    select(pasted);
    return true;
  };

  /** キーで貼り付けたときは、コピーした元から右下にずらす。 */
  const pasteShifted = async () => {
    const by = (pasteCount + 1) * PASTE_SHIFT;
    if (await paste((objects) => shiftObjects(objects, by))) setPasteCount((n) => n + 1);
  };

  const { screenToFlowPosition } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // 開いているメニューの対象。閉じても残し、閉じる間の動きのあいだ中身が消えないようにする
  const [menuTarget, setMenuTarget] = useState<MenuTarget>({ kind: "object" });
  // 右クリックが何に当たったか。React Flow のハンドラーで入れ、メニューを開くかを決めたら空にする
  const pointedAt = useRef<MenuTarget | null>(null);
  const [addCardDialogOpen, setAddCardDialogOpen] = useState(false);
  // カードを足すダイアログを開いている間は、後ろのキャンバスに効かせない。ダイアログの余白を押すと
  // フォーカスが検索欄から外れ、打ち間違いを消すつもりの Backspace で、選んでいるカードが消えるため
  const hotkeys = { enabled: !addCardDialogOpen, preventDefault: true };
  // mod は Mac では ⌘、それ以外では Ctrl。文字を打つ欄では動かず、欄の文字を選ぶ既定の動きに任せる
  useHotkeys("mod+a", () => select(canvas.objects), hotkeys);
  useHotkeys("mod+z", undo, hotkeys);
  useHotkeys("mod+shift+z", redo, hotkeys);
  // Mac のキーボードの delete キーは Backspace として届く
  useHotkeys("delete, backspace", () => removeObjects(selected), hotkeys);
  // 何も選んでいないときは、ページの文字のコピーに任せる
  useHotkeys("mod+c", () => copyObjects(selected), {
    ...hotkeys,
    enabled: hotkeys.enabled && selected.length > 0,
  });
  useHotkeys("mod+v", () => void pasteShifted(), hotkeys);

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
        id: newCanvasObjectId(),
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
          // React Flow の CSS は Tailwind の土台より弱い層に入り、border を 0 にされるので、
          // React Flow が読む CSS 変数ではなく、囲みの要素に直接当てる
          className="[&_.react-flow\_\_selection]:border [&_.react-flow\_\_selection]:border-primary/60 [&_.react-flow\_\_selection]:bg-primary/5"
          fitView
        >
          <Background />
          <Controls />
          {/* 右下の隅は React Flow の帰属表示が使うので、その上に置く */}
          <Panel position="bottom-right" className="mr-8! mb-8!">
            <AddCardDialog onSelect={placeCard} onOpenChange={setAddCardDialogOpen} />
          </Panel>
        </ReactFlow>
      </ContextMenuTrigger>
      {(() => {
        switch (menuTarget.kind) {
          case "object":
            return <ObjectMenu objects={selected} onCopy={copyObjects} onRemove={removeObjects} />;
          case "pane":
            // メニューから貼り付けたときは、貼り付けるものの左上を右クリックした位置に合わせる
            return (
              <PaneMenu
                onPaste={() => void paste((objects) => alignTopLeft(objects, menuTarget.at))}
              />
            );
        }
      })()}
    </ContextMenu>
  );
}

import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
} from "@xyflow/react";
import { cn } from "cn";
import { useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import "@xyflow/react/dist/style.css";

import { SCREEN_CONTROL } from "@/components/screen-control";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { CanvasId } from "@/domain/value-objects/canvas-id";
import type { CardId } from "@/domain/value-objects/card-id";
import { AddCardDialog } from "@/features/canvas/components/add-card-dialog";
import { CountToolbars } from "@/features/canvas/components/count-toolbars";
import { FrameLabels } from "@/features/canvas/components/frame-labels";
import { MarkerFilter } from "@/features/canvas/components/marker-filter";
import { ObjectMenu } from "@/features/canvas/components/menus/object-menu";
import { PaneMenu } from "@/features/canvas/components/menus/pane-menu";
import { CardNode } from "@/features/canvas/components/nodes/card-node";
import { FrameNode } from "@/features/canvas/components/nodes/frame-node";
import { PileNode } from "@/features/canvas/components/nodes/pile-node";
import { RemoteCursors } from "@/features/canvas/components/remote-cursors";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasObject } from "@/features/canvas/domain/canvas/canvas";
import { cardAt } from "@/features/canvas/domain/canvas/queries";
import type { Position } from "@/features/canvas/domain/position";
import { type OpenedCanvas, useCanvas } from "@/features/canvas/use-canvas";
import { useCanvasClipboard } from "@/features/canvas/use-canvas-clipboard";
import { CanvasEditContext } from "@/features/canvas/use-canvas-edit";
import { useDrop } from "@/features/canvas/use-drop";
import { useFlowPoint } from "@/features/canvas/use-flow-point";
import { useObjectFlowNodes } from "@/features/canvas/use-object-flow-nodes";
import { useOpenPile } from "@/features/canvas/use-open-pile";

/** 描くものの kind ごとに描くコンポーネント。 */
const nodeTypes = { card: CardNode, pile: PileNode, frame: FrameNode } satisfies Record<
  CanvasObject["kind"],
  unknown
>;

/**
 * キャンバスの外にあって、フォーカスがあるあいだキャンバスのショートカットを止める要素。
 * tabindex="-1" は含めない。キャンバスの地を押すと、フォーカスはキャンバスを囲むスクロールの枠（tabindex="-1"）に移るため。
 */
const OUTSIDE_CONTROLS =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** 右クリックが当たったもの。選んだオブジェクトか、何もないところ（右クリックした位置を持つ）。 */
type MenuTarget = { readonly kind: "object" } | { readonly kind: "pane"; readonly at: Position };

/** キャンバスの中身を表示し、動かしたオブジェクトを collab に書く。キャンバスを替えるときは、呼ぶ側が key に canvasId を渡す。 */
export function CanvasView({ canvasId }: { canvasId: CanvasId }) {
  const opened = useCanvas(canvasId);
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
  draggedByOthers,
  locked,
  gatherable,
  dropPreview,
  edit,
  // presence をまるごと関数に閉じ込めない。ほかの人が動くたびに presence は作り直されるので、
  // onSelectionChange が作り直され、React Flow が同じ選択を送り直すため
  presence: { others, cursors, setCursor, setSelection, setDragging },
  undo,
  redo,
}: OpenedCanvas) {
  const flowPoint = useFlowPoint();
  const [addCardDialogOpen, setAddCardDialogOpen] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const shortcuts = {
    // カードを足すダイアログを開いている間は、後ろのキャンバスに効かせない。ダイアログの余白を押すと
    // フォーカスが検索欄から外れ、打ち間違いを消すつもりの Backspace で、選んでいるカードが消えるため
    enabled: !addCardDialogOpen,
    preventDefault: true,
    // キーは document で受けるので、キャンバスの外のボタンやタブ（右のパネル・左のキャンバスの一覧）にフォーカスがあるときは効かせない。
    // 効かせると、タブを押してから打った Backspace で、選んでいるカードが消えるため。
    // 「キャンバスの中にフォーカスがあるときだけ効かせる」にはしない。キャンバスの地を押しても、フォーカスはキャンバスの中に入らないため
    ignoreEventWhen: (event: KeyboardEvent) =>
      event.target instanceof Element &&
      !(pane.current?.contains(event.target) ?? false) &&
      event.target.closest(OUTSIDE_CONTROLS) !== null,
  };

  const { openPile, open: openPileOf, close: closePile } = useOpenPile(canvas, shortcuts);
  const { preview, onDragOver, onDrop } = useDrop({ dropPreview, edit });
  const { nodes, onNodesChange, onDrag, onDragStop, select, selected, dragging } =
    useObjectFlowNodes({
      canvas,
      preview,
      openPile,
      others,
      draggedByOthers,
      locked,
      onMove: edit.move,
      onDragOver: (moves, pointer) => {
        onDragOver(moves, pointer);
        setDragging(moves);
      },
      onDrop: (moves, pointer) => {
        onDrop(moves, pointer);
        // 落とした位置を書いてから空にする。ほかの人の画面で、書いた位置が届く前に元の位置へ戻って見えないため
        setDragging([]);
      },
    });
  const { copy, paste } = useCanvasClipboard({ canvas, selected, edit, select, shortcuts });

  // mod は Mac では ⌘、それ以外では Ctrl。文字を打つ欄では動かず、欄の文字を選ぶ既定の動きに任せる
  useHotkeys(
    "mod+a",
    () => select([...canvas.frames, ...canvas.items].map((o) => o.id)),
    shortcuts,
  );
  useHotkeys("mod+z", undo, shortcuts);
  useHotkeys("mod+shift+z", redo, shortcuts);
  // Mac のキーボードの delete キーは Backspace として届く
  useHotkeys("delete, backspace", () => edit.remove(selected), shortcuts);

  /**
   * 枠を選ぶ。枠は囲んで選ばないよう selectable を外しているので、帯か名前の札を押したときにここで選ぶ。
   * Shift なら、ほかのものと同じく、選んでいなければ足し、選んでいれば外す。
   */
  const selectFrame = (id: CanvasObjectId, shift: boolean) => {
    const rest = selected.map((o) => o.id).filter((other) => other !== id);
    const wasSelected = rest.length < selected.length;
    select(shift ? [...rest, ...(wasSelected ? [] : [id])] : [id]);
  };
  // 名前を打っている枠。名前の札をダブルクリックしたときと、上の線の帯をダブルクリックしたときに入れる
  const [renaming, setRenaming] = useState<CanvasObjectId | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  // 開いているメニューの対象。閉じても残し、閉じる間の動きのあいだ中身が消えないようにする
  const [menuTarget, setMenuTarget] = useState<MenuTarget>({ kind: "object" });
  // 右クリックが何に当たったか。React Flow のハンドラーで入れ、メニューを開くかを決めたら空にする
  const pointedAt = useRef<MenuTarget | null>(null);

  /** 見えている範囲の中央に、カードの中心が来るように置く。 */
  const placeCard = (cardId: CardId) => {
    const rect = pane.current!.getBoundingClientRect();
    edit.addCard(
      cardId,
      flowPoint({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }),
    );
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
      <ContextMenuTrigger
        ref={pane}
        className="relative size-full"
        onPointerMove={(event) => setCursor(flowPoint(event))}
        onPointerLeave={() => setCursor(null)}
      >
        <MarkerFilter />
        <CanvasEditContext value={edit}>
          <ReactFlow
            nodes={nodes}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onSelectionChange={({ nodes: chosen }) => setSelection(chosen.map((n) => n.data.id))}
            // 選んだものを囲む枠をドラッグしたときも、React Flow は onNodeDragStop を呼ぶ。
            // onSelectionDragStop にも渡すと、1 回のドラッグを 2 回書いてしまう
            onNodeDrag={(event, _node, dragged) => onDrag(event, dragged)}
            onNodeDragStop={(event, _node, dragged) => onDragStop(event, dragged)}
            onNodeDoubleClick={(event, node) => {
              // 枠の上の線の帯をダブルクリックしたら、名前を変える
              if (node.type === "frame") setRenaming(node.data.id);
              if (node.type !== "pile") return;
              // 束を開き、ダブルクリックした位置のカードを選ぶ
              openPileOf(node.data.id);
              const card = cardAt(node.data, flowPoint(event));
              if (card !== undefined) select([card.id]);
            }}
            onNodeClick={(event, node) => {
              // 開いている束の外を押したら閉じる
              if (node.parentId !== openPile) closePile();
              if (node.type === "frame") selectFrame(node.data.id, event.shiftKey);
            }}
            onPaneClick={closePile}
            // React Flow の右クリックのハンドラーは、ContextMenuTrigger より先に届く
            onNodeContextMenu={(_, node) => {
              pointedAt.current = { kind: "object" };
              // 選んでいないカードを右クリックしたら、そのカードだけを選び直してメニューの対象にする
              if (!node.selected) select([node.data.id]);
            }}
            onSelectionContextMenu={() => {
              pointedAt.current = { kind: "object" };
            }}
            onPaneContextMenu={(event) => {
              pointedAt.current = { kind: "pane", at: flowPoint(event) };
            }}
            // 消すキーは useHotkeys で受け、ほかのショートカットと同じく文字を打つ欄では動かさない
            deleteKeyCode={null}
            // ダブルクリックは束を開くのに使う
            zoomOnDoubleClick={false}
            // 左ボタンのドラッグで囲んで選び、画面は Space を押しながらのドラッグ・中ボタンのドラッグ・スクロールで動かす。
            // 拡大と縮小は Ctrl＋ホイールかピンチ。Shift＋ホイールは横に動かす（React Flow が Mac 以外で読み替える）
            selectionOnDrag
            panOnDrag={[1]}
            panOnScroll
            // カードは重ねて置くので、囲みに少しでもかかったカードを選ぶ
            selectionMode={SelectionMode.Partial}
            multiSelectionKeyCode="Shift"
            // 選んだだけでは上に出さない。選択はほかの人に届かないので、出すと自分とほかの人で上下が違って見える。
            // 囲んで選ぶと隠れていたカードまで浮き、外すと沈むので、動かしていないのに上下がちらつく
            elevateNodesOnSelect={false}
            // React Flow の CSS は Tailwind の土台より弱い層に入り、border を 0 にされるので、
            // React Flow が読む CSS 変数ではなく、囲みの要素に直接当てる
            // 囲んで選ぶ枠は、選んだものの線と同じ青にする。右下の帰属表示は卓の上で目立たせない
            // （String.raw にするのは、Tailwind が _ を空白に読み替えないよう \_ と書くため）
            className={String.raw`[&_.react-flow\_\_selection]:rounded-md [&_.react-flow\_\_selection]:border [&_.react-flow\_\_selection]:border-selection/60 [&_.react-flow\_\_selection]:bg-selection/8 [&_.react-flow\_\_attribution]:bg-transparent [&_.react-flow\_\_attribution]:text-[10px] [&_.react-flow\_\_attribution_a]:text-neutral-400`}
            fitView
          >
            <Background />
            {/* 拡大・縮小のボタンは画面の操作なので、ホワイトボードに貼るマグネットにせず、一覧を開くボタンとそろえる */}
            <Controls
              className={cn(
                SCREEN_CONTROL,
                "m-4! overflow-hidden rounded-full",
                String.raw`[&_.react-flow\_\_controls-button]:size-9 [&_.react-flow\_\_controls-button]:border-0 [&_.react-flow\_\_controls-button]:bg-transparent [&_.react-flow\_\_controls-button]:text-inherit [&_.react-flow\_\_controls-button:hover]:bg-black/6`,
                "[&_svg]:max-h-3.5! [&_svg]:max-w-3.5!",
              )}
            />
            <RemoteCursors cursors={cursors} />
            <FrameLabels
              frames={canvas.frames}
              locked={locked}
              renaming={renaming}
              onRenaming={setRenaming}
              onSelect={(frame, shift) => {
                closePile();
                selectFrame(frame.id, shift);
              }}
            />
            <CountToolbars
              items={
                dragging ? [] : canvas.items.filter((i) => selected.some((o) => o.id === i.id))
              }
              onIncrease={edit.increase}
              onDecrease={(pile) => {
                // 2 枚の束は 1 枚のカードに戻り、束は消える。選択の中の束を残るカードに入れ替え、ボタンを出したままにする
                if (pile.cards.length === 2)
                  select([
                    ...selected.map((o) => o.id).filter((id) => id !== pile.id),
                    pile.cards[0].id,
                  ]);
                edit.decrease(pile);
              }}
            />
            {/* 右下の隅は React Flow の帰属表示が使うので、その上に置く */}
            <Panel position="bottom-right" className="mr-8! mb-8!">
              <AddCardDialog onSelect={placeCard} onOpenChange={setAddCardDialogOpen} />
            </Panel>
          </ReactFlow>
        </CanvasEditContext>
      </ContextMenuTrigger>
      {(() => {
        switch (menuTarget.kind) {
          case "object":
            return (
              <ObjectMenu
                items={selected}
                gatherable={gatherable(selected)}
                onCopy={copy}
                onGather={edit.gather}
                onRemove={edit.remove}
              />
            );
          case "pane":
            // メニューから貼り付けたときは、貼り付けるものの左上を右クリックした位置に合わせる
            return (
              <PaneMenu
                onPaste={() => void paste(menuTarget.at)}
                // 枠の左上を、右クリックした位置に合わせる
                onAddFrame={() => edit.addFrame(menuTarget.at)}
              />
            );
        }
      })()}
    </ContextMenu>
  );
}

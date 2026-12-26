import {
  Background,
  Controls,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  ViewportPortal,
} from "@xyflow/react";
import { cn } from "cn";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { useTranslation } from "react-i18next";

import "@xyflow/react/dist/style.css";

import { PatchedReactFlow as ReactFlow } from "@/components/patched-react-flow";
import { SCREEN_CONTROL } from "@/components/screen-control";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { CanvasId } from "@/domain/value-objects/canvas-id";
import type { CardPrint } from "@/domain/value-objects/card-print";
import { CANVAS_DOTS } from "@/features/canvas/appearance/canvas-dots";
import { clearCenterX, clearCenterY } from "@/features/canvas/appearance/clear-center";
import { CanvasConnecting } from "@/features/canvas/components/canvas-loading";
import { DrawingInput } from "@/features/canvas/components/drawing-input";
import { DrawingToolbar } from "@/features/canvas/components/drawing-toolbar";
import { HistoryButtons } from "@/features/canvas/components/history-buttons";
import { MarkerFilter } from "@/features/canvas/components/marker-filter";
import { ObjectMenu } from "@/features/canvas/components/menus/object-menu";
import { PaneMenu } from "@/features/canvas/components/menus/pane-menu";
import { SelectionToolbar } from "@/features/canvas/components/menus/selection-toolbar";
import { CardNode } from "@/features/canvas/components/nodes/card-node";
import { FrameNode } from "@/features/canvas/components/nodes/frame-node";
import { StrokeHaloNode } from "@/features/canvas/components/nodes/stroke-halo-node";
import { StrokeNode } from "@/features/canvas/components/nodes/stroke-node";
import { TextNode } from "@/features/canvas/components/nodes/text-node";
import { RemoteCursors } from "@/features/canvas/components/remote-cursors";
import { TextEditor } from "@/features/canvas/components/text-editor";
import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasObject } from "@/features/canvas/domain/canvas/canvas";
import { allObjects } from "@/features/canvas/domain/canvas/queries";
import type { Dragged } from "@/features/canvas/domain/commands/move";
import type { Position } from "@/features/canvas/domain/position";
import type { ViewedCard } from "@/features/canvas/domain/viewed-card";
import { type OpenedCanvas, useCanvas } from "@/features/canvas/use-canvas";
import { useCanvasClipboard } from "@/features/canvas/use-canvas-clipboard";
import { CanvasEditContext } from "@/features/canvas/use-canvas-edit";
import { useCanvasShortcuts } from "@/features/canvas/use-canvas-shortcuts";
import { useProvideCardPlacement } from "@/features/canvas/use-card-placement";
import { useDrawingTool } from "@/features/canvas/use-drawing-tool";
import { useDrop } from "@/features/canvas/use-drop";
import { type Pointer, useFlowPoint } from "@/features/canvas/use-flow-point";
import { LockedContext } from "@/features/canvas/use-locked";
import { useObjectFlowNodes } from "@/features/canvas/use-object-flow-nodes";
import { openPanelRects } from "@/features/canvas/use-panel";
import { TextEditingContext } from "@/features/canvas/use-text-editing";
import { useIsMobile } from "@/hooks/use-mobile";

/** 描くものの kind ごとに描くコンポーネントと、線の縁。 */
const nodeTypes = {
  card: CardNode,
  frame: FrameNode,
  stroke: StrokeNode,
  "stroke-halo": StrokeHaloNode,
  text: TextNode,
} satisfies Record<CanvasObject["kind"] | "stroke-halo", unknown>;

/**
 * React Flow が描く要素に当てるクラス。String.raw にするのは、Tailwind が _ を空白に読み替えないよう \_ と書くため。
 * コンポーネントの中には書かない。React Compiler は \_ を含む String.raw のあるコンポーネントを変換せず、
 * ほかの人のカーソルが動くたびに、キャンバス全体が描き直されるため。
 */
const FLOW = {
  // ノードを並べる層で重なりを閉じ、ノードの zIndex（描く順の番号）をノードの間でだけ比べる。
  // 閉じないと、ノードの後ろに置く ViewportPortal の中身（描いている途中の線・置いている途中のテキスト）が、
  // zIndex が 1 以上のノードの下に隠れる
  isolatedNodes: String.raw`[&_.react-flow\_\_nodes]:isolate`,
  // 囲んで選んだ後に React Flow が選んだもの全体にかぶせる四角は、マウスを素通りさせる。
  // 受けると、下にあるカードの枚数のボタンを押せない。まとめて動かすのは、選んだもののどれかをドラッグして行う
  selectedArea: String.raw`[&_.react-flow\_\_nodesselection-rect]:pointer-events-none`,
  // React Flow が地に当てるつかむ手のカーソルを、持っている道具のカーソルで上書きする
  crosshairCursor: String.raw`[&_.react-flow\_\_pane]:cursor-crosshair!`,
  textCursor: String.raw`[&_.react-flow\_\_pane]:cursor-text!`,
  // React Flow の CSS は Tailwind の土台より弱い層に入り、border を 0 にされるので、
  // React Flow が読む CSS 変数ではなく、囲みの要素に直接当てる
  // 囲んで選ぶ枠は、選んだものの線と同じ青にする。帰属表示は目立たせず、
  // ボードの角の丸みに切られないよう内側へ寄せる。狭い画面では、下の端をペンのトレイが占めるので右上に移す
  selectionAndAttribution: String.raw`[&_.react-flow\_\_selection]:rounded-md [&_.react-flow\_\_selection]:border [&_.react-flow\_\_selection]:border-selection/60 [&_.react-flow\_\_selection]:bg-selection/8 [&_.react-flow\_\_attribution]:mx-3 [&_.react-flow\_\_attribution]:mt-1 [&_.react-flow\_\_attribution]:max-md:inset-[0_0_auto_auto] [&_.react-flow\_\_attribution]:bg-transparent [&_.react-flow\_\_attribution]:text-[10px] [&_.react-flow\_\_attribution_a]:text-muted-foreground/70`,
  controlButtons: String.raw`[&_.react-flow\_\_controls-button]:size-8 [&_.react-flow\_\_controls-button]:rounded-full [&_.react-flow\_\_controls-button]:border-0 [&_.react-flow\_\_controls-button]:bg-transparent [&_.react-flow\_\_controls-button]:text-inherit [&_.react-flow\_\_controls-button]:transition-colors [&_.react-flow\_\_controls-button:hover]:bg-muted`,
};

/** 置いている途中の、まだ書いていないテキスト。中身を打って欄を離れたときに書く。 */
type NewText = { readonly id: CanvasObjectId; readonly at: Position };

/** 右クリックが当たったもの。選んだオブジェクトか、何もないところ（右クリックした位置を持つ）。 */
type MenuTarget = { readonly kind: "object" } | { readonly kind: "pane"; readonly at: Position };

/**
 * 「カードを追加」のパネルから持ってきたカード。離す前に見せるだけのカードは描かないので、id は動くたびに振ってよい。
 */
const carried = (print: CardPrint, id = newCanvasObjectId()): Dragged => ({
  kind: "card",
  id,
  print,
});

/** カードをダブルクリックした。今上に向けている面を渡す。 */
type OnOpenCard = (card: ViewedCard) => void;

/** キャンバスの中身を表示し、動かしたオブジェクトを collab に書く。キャンバスを替えるときは、呼ぶ側が key に canvasId を渡す。 */
export function CanvasView({
  canvasId,
  onOpenCard,
}: {
  canvasId: CanvasId;
  onOpenCard: OnOpenCard;
}) {
  const opened = useCanvas(canvasId);
  if (opened === null) return <CanvasConnecting />;
  return (
    // カードを置く位置を決める Flow が、ReactFlow の外で見えている範囲を読めるよう Provider を外側に置く
    <ReactFlowProvider>
      <Flow {...opened} onOpenCard={onOpenCard} />
    </ReactFlowProvider>
  );
}

function Flow({
  canvas,
  draggedByOthers,
  locked,
  dropPreview,
  edit,
  // presence をまるごと関数に閉じ込めない。ほかの人が動くたびに presence は作り直されるので、
  // onSelectionChange が作り直され、React Flow が同じ選択を送り直すため
  presence: { others, cursors, setCursor, setSelection, setDragging, setEditing },
  history,
  onOpenCard,
}: OpenedCanvas & { onOpenCard: OnOpenCard }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const flowPoint = useFlowPoint();
  const { getZoom } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const shortcuts = useCanvasShortcuts(pane);

  const { preview, onDragOver, onDragCancel, onDrop } = useDrop({ dropPreview, edit });
  const drawing = useDrawingTool(shortcuts);
  const { tool, setTool } = drawing;
  const [erasing, setErasing] = useState<ReadonlySet<CanvasObjectId>>(new Set());
  const [newText, setNewText] = useState<NewText | null>(null);
  // 打っているテキストと幅を変えているテキスト。ほかの人が消したら、打つのをやめたとみなす
  const [editingText, setEditingText] = useState<CanvasObjectId | null>(null);
  const [resizingText, setResizingText] = useState<CanvasObjectId | null>(null);
  const [fontSizePreview, setFontSizePreview] = useState<number | null>(null);
  const exists = (id: CanvasObjectId | null) =>
    id !== null && canvas.drawings.some((d) => d.id === id) ? id : null;
  const editing = exists(editingText);
  const touchingText = newText?.id ?? editing ?? exists(resizingText);
  // setEditing は描くたびに作り直されるので、変わったときだけ配るよう、依存に入れない
  const publishEditing = useEffectEvent(setEditing);
  useEffect(() => publishEditing(touchingText), [touchingText]);

  const { nodes, haloZIndex, onNodesChange, onDrag, onDragStop, select, selected } =
    useObjectFlowNodes({
      canvas,
      preview,
      others,
      draggedByOthers,
      locked,
      interactive: tool === "select",
      fading: erasing,
      onMove: edit.move,
      onDragOver: (moves, pointer) => {
        onDragOver({ kind: "objects", moves }, pointer);
        setDragging(moves);
      },
      onDrop: (moves, pointer) => {
        onDrop({ kind: "objects", moves }, pointer);
        // 落とした位置を書いてから空にする。ほかの人の画面で、書いた位置が届く前に元の位置へ戻って見えないため
        setDragging([]);
      },
    });
  const { copy, paste, duplicate } = useCanvasClipboard({
    canvas,
    selected,
    edit,
    select,
    shortcuts,
  });

  // mod は Mac では ⌘、それ以外では Ctrl。文字を打つ欄では動かず、欄の文字を選ぶ既定の動きに任せる
  useHotkeys("mod+a", () => select(allObjects(canvas).map((o) => o.id)), shortcuts);
  const selectedTexts = selected.filter((o) => o.kind === "text");

  /** テキストを持っているとき、押したところに新しいテキストを置き、すぐ打てるようにする。 */
  const placeText = (pointer: Pointer) => {
    setNewText({ id: newCanvasObjectId(), at: flowPoint(pointer) });
  };
  /** フレームを持っているとき、押したところを左上にして空の枠を置き、続けて動かせるよう選ぶ道具に戻す。 */
  const placeFrame = (pointer: Pointer) => {
    edit.addFrame(flowPoint(pointer), t("frame.defaultName"));
    setTool("select");
  };
  useHotkeys("mod+z", history.undo, shortcuts);
  useHotkeys("mod+shift+z", history.redo, shortcuts);
  // Mac のキーボードの delete キーは Backspace として届く
  const removeSelected = () => edit.remove(selected);
  useHotkeys("delete, backspace", removeSelected, shortcuts);

  /**
   * 枠を選ぶ。枠は囲んで選ばないよう selectable を外しているので、名前の札を押したときにここで選ぶ。
   * Shift なら、ほかのものと同じく、選んでいなければ足し、選んでいれば外す。
   */
  const selectFrame = (id: CanvasObjectId, shift: boolean) => {
    const rest = selected.map((o) => o.id).filter((other) => other !== id);
    const wasSelected = rest.length < selected.length;
    select(shift ? [...rest, ...(wasSelected ? [] : [id])] : [id]);
  };

  const openCard = ({ cardId, editionId, side }: ViewedCard) =>
    onOpenCard({ cardId, editionId, side });

  const [menuOpen, setMenuOpen] = useState(false);
  // 開いているメニューの対象。閉じても残し、閉じる間の動きのあいだ中身が消えないようにする
  const [menuTarget, setMenuTarget] = useState<MenuTarget>({ kind: "object" });
  // 右クリックが何に当たったか。React Flow のハンドラーで入れ、メニューを開くかを決めたら空にする
  const pointedAt = useRef<MenuTarget | null>(null);

  /** 「カードを追加」のパネルから持ってきたカードを、pointer の位置で離せるか。キャンバスの外とパネルの上では離せない。 */
  const overPane = (pointer: Pointer) => {
    // カーソルに付けたカード（CarriedCardCursor）はマウスを素通りさせるので、その下にあるものが返る
    const under = document.elementFromPoint(pointer.clientX, pointer.clientY);
    return under !== null && pane.current!.contains(under);
  };
  // 「カードを追加」のパネルからカードを置く
  useProvideCardPlacement({
    // 開いているパネルに隠れていない範囲の中央に、カードの中心が来るように置く
    place: (print) => {
      const rect = pane.current!.getBoundingClientRect();
      const panels = openPanelRects();
      edit.addCard(
        print,
        flowPoint({
          clientX: clearCenterX(rect, panels),
          clientY: clearCenterY(rect, panels),
        }),
      );
    },
    zoom: getZoom,
    dragOver: (print, pointer) =>
      overPane(pointer) ? onDragOver(carried(print), pointer) : onDragCancel(),
    drop: (print, pointer) => {
      if (!overPane(pointer)) return onDragCancel();
      const id = newCanvasObjectId();
      onDrop(carried(print, id), pointer);
      // 貼り付けたときと同じく、置いたカードを選ぶ。続けて動かしたり、枚数を変えたりするため
      select([id]);
    },
    cancel: onDragCancel,
  });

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
        className={cn(
          "relative size-full",
          FLOW.isolatedNodes,
          FLOW.selectedArea,
          (tool === "pen" || tool === "eraser" || tool === "frame") && FLOW.crosshairCursor,
          tool === "text" && FLOW.textCursor,
        )}
        onPointerMove={(event) => setCursor(flowPoint(event))}
        onPointerLeave={() => setCursor(null)}
      >
        <MarkerFilter />
        <CanvasEditContext value={edit}>
          <LockedContext value={locked}>
            <TextEditingContext
              value={{
                editing,
                setEditing: setEditingText,
                setResizing: setResizingText,
                fontSizePreview,
              }}
            >
              <ReactFlow
                nodes={nodes}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onSelectionChange={({ nodes: chosen }) =>
                  setSelection(chosen.map((n) => n.data.id))
                }
                onNodeDrag={(event, _node, dragged) => onDrag(event, dragged)}
                onNodeDragStop={(event, _node, dragged) => onDragStop(event, dragged)}
                onNodeDoubleClick={(_, node) => {
                  if (node.type === "text") setEditingText(node.data.id);
                  if (node.type === "card") openCard(node.data);
                }}
                onNodeClick={(event, node) => {
                  if (node.type === "frame") selectFrame(node.data.id, event.shiftKey);
                }}
                onPaneClick={(event) => {
                  if (tool === "text" && newText === null) placeText(event);
                  if (tool === "frame") placeFrame(event);
                }}
                // React Flow の右クリックのハンドラーは、ContextMenuTrigger より先に届く
                onNodeContextMenu={(_, node) => {
                  pointedAt.current = { kind: "object" };
                  // 選んでいないカードを右クリックしたら、そのカードだけを選び直してメニューの対象にする
                  if (!node.selected) select([node.data.id]);
                }}
                onPaneContextMenu={(event) => {
                  pointedAt.current = { kind: "pane", at: flowPoint(event) };
                }}
                // 消すキーは useHotkeys で受け、ほかのショートカットと同じく文字を打つ欄では動かさない
                deleteKeyCode={null}
                // ダブルクリックは、枠の名前とテキストの中身を変えるのと、カードの詳細を開くのに使う
                zoomOnDoubleClick={false}
                // 左ボタンのドラッグで囲んで選び、画面は Space を押しながらのドラッグ・中ボタンのドラッグ・スクロールで動かす。
                // 拡大と縮小は Ctrl＋ホイールかピンチ。Shift＋ホイールは横に動かす（React Flow が Mac 以外で読み替える）。
                // 選ぶ道具のほかを持っている間は、左ボタンを描く・消す・置くに使うので、囲んで選ばない
                selectionOnDrag={tool === "select"}
                panOnDrag={[1]}
                panOnScroll
                // カードは重ねて置くので、囲みに少しでもかかったカードを選ぶ
                selectionMode={SelectionMode.Partial}
                multiSelectionKeyCode="Shift"
                // 選んだだけでは上に出さない。選択はほかの人に届かないので、出すと自分とほかの人で上下が違って見える。
                // 囲んで選ぶと隠れていたカードまで浮き、外すと沈むので、動かしていないのに上下がちらつく
                elevateNodesOnSelect={false}
                className={FLOW.selectionAndAttribution}
                ariaLabelConfig={{
                  "controls.ariaLabel": t("canvas.controls"),
                  "controls.zoomIn.ariaLabel": t("canvas.zoomIn"),
                  "controls.zoomOut.ariaLabel": t("canvas.zoomOut"),
                  "controls.fitView.ariaLabel": t("canvas.fitView"),
                  "controls.interactive.ariaLabel": t("canvas.toggleInteractivity"),
                }}
                fitView
                // 右下は、「カードを追加」のパネルと、それを開くボタンに隠れる
                attributionPosition="bottom-left"
              >
                <Background {...CANVAS_DOTS} />
                {/* 拡大・縮小のボタンは画面の操作なので、一覧を開くボタンとそろえる。狭い画面では、ピンチで足りるので出さない */}
                <Controls
                  className={cn(
                    SCREEN_CONTROL,
                    "m-4 gap-0.5 rounded-[1.25rem] p-1 max-md:hidden",
                    FLOW.controlButtons,
                    "[&_svg]:max-h-3.5 [&_svg]:max-w-3.5",
                  )}
                />
                {isMobile && <HistoryButtons history={history} />}
                <RemoteCursors cursors={cursors} />
                {/* 動かしている間と、テキストを打つか幅を変えている間は、手元を隠さないよう出さない */}
                {isMobile &&
                  selected.length > 0 &&
                  touchingText === null &&
                  !nodes.some((n) => n.dragging) && (
                    <SelectionToolbar
                      selected={selected}
                      onOpenCard={openCard}
                      onDuplicate={duplicate}
                      onRemove={removeSelected}
                    />
                  )}
                {(tool === "pen" || tool === "eraser") && (
                  <DrawingInput
                    pane={pane}
                    tool={tool}
                    ink={drawing.penInk}
                    width={drawing.penWidth}
                    drawings={canvas.drawings}
                    locked={locked}
                    haloZIndex={haloZIndex}
                    onStroke={(points) => edit.addStroke(points, drawing.penInk, drawing.penWidth)}
                    onErasing={(ids) => setErasing(new Set(ids))}
                    onErase={edit.erase}
                  />
                )}
                {newText !== null && (
                  <ViewportPortal>
                    <div
                      className="absolute"
                      style={{ transform: `translate(${newText.at.x}px, ${newText.at.y}px)` }}
                    >
                      <TextEditor
                        initial=""
                        fontSize={drawing.fontSize}
                        ink={drawing.textInk}
                        width={null}
                        onCommit={(text) => {
                          edit.addText(newText.id, newText.at, {
                            text,
                            width: null,
                            fontSize: drawing.fontSize,
                            ink: drawing.textInk,
                          });
                          setNewText(null);
                          // 置いたら選ぶ道具に戻し、置いたテキストを選ぶ。続けて動かしたり、大きさを変えたりするため
                          setTool("select");
                          if (text.trim() !== "") select([newText.id]);
                        }}
                      />
                    </div>
                  </ViewportPortal>
                )}
                <DrawingToolbar
                  drawing={drawing}
                  selectedText={selectedTexts[0] ?? null}
                  onTextStyle={(style) => edit.editText(selectedTexts, style)}
                  onFontSizePreview={setFontSizePreview}
                />
              </ReactFlow>
            </TextEditingContext>
          </LockedContext>
        </CanvasEditContext>
      </ContextMenuTrigger>
      {(() => {
        switch (menuTarget.kind) {
          case "object":
            return <ObjectMenu onCopy={copy} onRemove={removeSelected} />;
          case "pane":
            // メニューから貼り付けたときは、貼り付けるものの左上を右クリックした位置に合わせる
            return <PaneMenu onPaste={() => void paste(menuTarget.at)} />;
        }
      })()}
    </ContextMenu>
  );
}

import { NodeResizeControl, type NodeProps, ResizeControlVariant } from "@xyflow/react";
import { cn } from "cn";
import { useRef } from "react";

import { inkColors } from "@/features/canvas/appearance/colors";
import { textBlock, textSize } from "@/features/canvas/appearance/text-look";
import { TextEditor } from "@/features/canvas/components/text-editor";
import type { Text } from "@/features/canvas/domain/canvas/canvas";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";
import { useTextEditing } from "@/features/canvas/use-text-editing";

/** 幅を変えるときの、いちばん狭い幅（キャンバスの上の px）。 */
const MIN_WIDTH = 40;

/**
 * 置いたテキスト。ダブルクリックで中身を打つ（canvas-view の onNodeDoubleClick）。
 * 選んでいる間は右の端をドラッグして幅を変えられ、変えた幅で折り返す。幅を変えるまでは折り返さず、中身に合わせて広がる。
 * 幅は離したときに 1 回だけ書く。ドラッグしている間は、React Flow が持つ幅が data に入る（use-object-flow-nodes）。
 */
export function TextNode({ data, selected, draggable }: NodeProps<ObjectFlowNode<Text>>) {
  const edit = useCanvasEdit();
  const { editing, setEditing, setResizing, fontSizePreview } = useTextEditing();
  const startWidth = useRef<number | null>(null);
  // 道具の帯で大きさを打っている間は、選んでいるテキストをその大きさで見せる。書くのは打ち終えたとき
  const fontSize = selected && fontSizePreview !== null ? fontSizePreview : data.fontSize;
  if (editing === data.id)
    return (
      <TextEditor
        initial={data.text}
        fontSize={data.fontSize}
        ink={data.ink}
        width={data.width}
        onCommit={(text) => {
          edit.editText([data], { text });
          setEditing(null);
        }}
      />
    );
  return (
    <div
      className={cn(
        textBlock(data.width),
        inkColors[data.ink].ink,
        selected && "rounded-sm outline-2 outline-offset-4 outline-selection",
      )}
      style={textSize(fontSize, data.width)}
    >
      {data.text}
      {selected && draggable && (
        <NodeResizeControl
          variant={ResizeControlVariant.Line}
          position="right"
          resizeDirection="horizontal"
          minWidth={MIN_WIDTH}
          onResizeStart={(_, { width: start }) => {
            startWidth.current = Math.round(start);
            setResizing(data.id);
          }}
          onResizeEnd={(_, { width: resized }) => {
            // 動かさずに離したときも呼ばれる。書くと、中身に合わせて広がるテキストの幅が固まるので書かない
            if (Math.round(resized) !== startWidth.current)
              edit.editText([data], { width: Math.round(resized) });
            setResizing(null);
          }}
          // 線の幅を広げて、つかみやすくする
          className="border-0! border-r-4! border-transparent! hover:border-selection/60!"
        />
      )}
    </div>
  );
}

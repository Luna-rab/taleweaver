import { useEffect, useRef, useState } from "react";

import type { CanvasId } from "@/domain/value-objects/canvas-id";
import { frameColors, inkColors } from "@/features/canvas/appearance/colors";
import { FRAME_LINE_WIDTH, frameOutline } from "@/features/canvas/appearance/frame-outline";
import { placedStrokePath, strokeHalo } from "@/features/canvas/appearance/stroke-path";
import { textBlock, textSize } from "@/features/canvas/appearance/text-look";
import { thumbnailBox } from "@/features/canvas/appearance/thumbnail-box";
import { CARD_SIZE } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { useCanvasThumbnail } from "@/features/canvas/use-canvas-thumbnail";
import { imageOf } from "@/features/catalog/appearance/card-face";

/**
 * キャンバスの中身を縮小した絵。大きさは親が決める。画面に入るまで中身を読まない。
 * 読み込み中と、何も置いていないとき、読めなかったときは、何も描かない。
 */
export function CanvasThumbnail({ canvasId }: { canvasId: CanvasId }) {
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setSeen(true);
      observer.disconnect();
    });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={root} aria-hidden className="size-full">
      {seen && <Picture canvasId={canvasId} />}
    </div>
  );
}

const translate = ({ x, y }: Position) => `translate(${x} ${y})`;

function Picture({ canvasId }: { canvasId: CanvasId }) {
  const thumbnail = useCanvasThumbnail(canvasId);
  if (thumbnail === undefined) return null;
  const { canvas, cards } = thumbnail;
  const box = thumbnailBox(canvas);
  if (box === null) return null;
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} className="size-full">
      {canvas.frames.map(({ id, position, size, color }) => (
        <path
          key={id}
          transform={translate(position)}
          d={frameOutline(size)}
          fill="currentColor"
          fillOpacity={0.1}
          stroke="currentColor"
          strokeWidth={FRAME_LINE_WIDTH}
          className={frameColors[color]}
        />
      ))}
      {canvas.cards.map(({ id, position, cardId, editionId, side }) => {
        const card = cards.get(cardId);
        const image = card && imageOf(card, editionId, side);
        return image ? (
          <image key={id} {...position} {...CARD_SIZE} href={image.path} />
        ) : (
          <rect key={id} {...position} {...CARD_SIZE} rx={7} className="fill-muted-foreground" />
        );
      })}
      {/* 縁をどの線よりも下に描く理由は strokeHalo に書く */}
      {canvas.drawings.map(
        (drawing) =>
          drawing.kind === "stroke" && (
            <path
              key={drawing.id}
              transform={translate(drawing.position)}
              d={placedStrokePath(drawing.id, drawing.points, drawing.width)}
              className={strokeHalo}
            />
          ),
      )}
      {canvas.drawings.map((drawing) =>
        drawing.kind === "stroke" ? (
          <path
            key={drawing.id}
            transform={translate(drawing.position)}
            d={placedStrokePath(drawing.id, drawing.points, drawing.width)}
            fill="currentColor"
            className={inkColors[drawing.ink]}
          />
        ) : (
          // 大きさは中身で決まり、描く前には分からないので、1px の箱からはみ出させて描く
          <foreignObject
            key={drawing.id}
            {...drawing.position}
            width={1}
            height={1}
            className={`overflow-visible ${inkColors[drawing.ink]}`}
          >
            <div
              className={textBlock(drawing.width)}
              style={textSize(drawing.fontSize, drawing.width)}
            >
              {drawing.text}
            </div>
          </foreignObject>
        ),
      )}
    </svg>
  );
}

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Position } from "@/features/canvas/domain/position";

/** 動かすものと、動かした先のキャンバスの上の位置。 */
export type Move = { readonly id: CanvasObjectId; readonly to: Position };

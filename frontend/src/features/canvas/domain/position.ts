import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

/** キャンバスの上の位置。 */
export type Position = { readonly x: number; readonly y: number };

/** 動かすものと、動かした先のキャンバスの上の位置。 */
export type Move = { readonly id: CanvasObjectId; readonly to: Position };

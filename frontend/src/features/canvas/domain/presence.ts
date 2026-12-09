import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import type { Move } from "@/features/canvas/domain/commands/move";
import type { Position } from "@/features/canvas/domain/position";

// 同じキャンバスを開いているほかの人が、今どこを指し、何を選び、何を動かしているか。
// 保存せず、つないでいる間だけ配る。キャンバスの中身ではないので、RawCanvas・Canvas には入れない。

/** 人を見分ける色。カーソルと選択の枠に使う。 */
export const PRESENCE_COLORS = [
  "red",
  "orange",
  "amber",
  "lime",
  "emerald",
  "sky",
  "violet",
  "pink",
] as const;
export type PresenceColor = (typeof PRESENCE_COLORS)[number];

/** 開いている人。認証がまだないので、ブラウザごとに名前と色を振る。 */
export type Guest = { readonly name: string; readonly color: PresenceColor };

/** 1 人分の、今の状態。 */
export type Presence = {
  readonly guest: Guest;
  /** キャンバスの上の位置。マウスがキャンバスの外にあれば null。 */
  readonly cursor: Position | null;
  readonly selection: readonly CanvasObjectId[];
  /** ドラッグしている間の、今の位置。落とすと空になり、位置は Yjs のドキュメントから届く。 */
  readonly dragging: readonly Move[];
  /** 中身を打っているか、幅を変えているテキスト。ほかの人からは触れないようにする。 */
  readonly editing: CanvasObjectId | null;
};

/** ほかの人の状態。client は接続ごとの番号で、同じ人が 2 つのタブで開いていても別の番号になる。 */
export type Peer = Presence & { readonly client: number };

/**
 * ほかの人の、カーソルを除いた状態（選んでいるもの・ドラッグしているもの）。カーソルとは分けて持つ。
 * カーソルはマウスが動くたびに変わるので、一緒に持つと、カーソルが動くたびにノードをすべて作り直すため。
 */
export type PeerActivity = Omit<Peer, "cursor">;

/** ほかの人のカーソル。マウスがキャンバスの外にある人は含めない。 */
export type PeerCursor = {
  readonly client: number;
  readonly guest: Guest;
  readonly at: Position;
};

/**
 * ほかの人がドラッグしているものと、その人の今の位置。2 人が同じものをドラッグしていたら、後に並ぶ人の位置にする。
 */
export function draggedBy(
  others: readonly Pick<Presence, "dragging">[],
): ReadonlyMap<CanvasObjectId, Position> {
  return new Map(others.flatMap((o) => o.dragging.map((m) => [m.id, m.to] as const)));
}

/**
 * ほかの人がドラッグしていて、自分からは触れないもの。選ぶ・動かす・押す・落とす先にする、のどれからも外す。
 * Yjs の上ではドラッグを始める前の位置にあり、見えている位置と違うので、触れると食い違うため。
 * 束や枠がドラッグされていたら、一緒に動いている中のものもロックする。
 * ほかの人が編集しているテキストもロックする。編集中の下書きはその人の手元にだけあり、確定するまで届かないので、
 * 触ると確定したときに食い違うため。
 */
export function lockedBy(
  dragged: ReadonlyMap<CanvasObjectId, Position>,
  canvas: Canvas,
  editing: readonly (CanvasObjectId | null)[],
): ReadonlySet<CanvasObjectId> {
  const moving = new Set([
    ...editing.flatMap((id) => (id === null ? [] : [id])),
    ...dragged.keys(),
    ...canvas.frames.flatMap((f) => (dragged.has(f.id) ? f.members : [])),
  ]);
  return new Set([
    ...moving,
    ...canvas.items.flatMap((i) =>
      i.kind === "pile" && moving.has(i.id) ? i.cards.map((c) => c.id) : [],
    ),
  ]);
}

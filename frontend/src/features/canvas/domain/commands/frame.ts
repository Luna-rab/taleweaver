import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type Frame,
  interpretCanvas,
  type PlacedCard,
} from "@/features/canvas/domain/canvas/canvas";
import { contains, frameById, frameMembers } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { settle } from "@/features/canvas/domain/commands/settle";
import type { FrameColor, FrameSort } from "@/features/canvas/domain/frame-settings";
import { CARD_HEIGHT, CARD_SIZE, CARD_WIDTH } from "@/features/canvas/domain/layout";
import type { Move, Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// 枠の設定を変える操作と、枠にカードを入れる操作。

/** 枠の名前を変える。空白だけの名前にはしない。 */
export function renameFrame(id: CanvasObjectId, name: string): CanvasChange {
  const trimmed = name.trim();
  return trimmed === ""
    ? noChange
    : { ...noChange, update: [{ id, kind: "frame", name: trimmed }] };
}

/** 枠の色を変える。 */
export function recolorFrame(id: CanvasObjectId, color: FrameColor): CanvasChange {
  return { ...noChange, update: [{ id, kind: "frame", color }] };
}

/** 枠の 1 行に並べる数を変える。null なら 1 行に並べる。 */
export function setFrameColumns(
  raw: RawCanvas,
  catalog: CardCatalog,
  id: CanvasObjectId,
  columns: number | null,
): CanvasChange {
  const frame = raw.objects.find((o) => o.id === id);
  // 同じ数を書くと、何も変わらない元に戻す操作が 1 つ増える
  if (frame?.kind !== "frame" || frame.columns === columns) return noChange;
  // 並べ直した位置を、中のカードの position にも書く（settle）
  return settle(raw, catalog, { ...noChange, update: [{ id, kind: "frame", columns }] });
}

/**
 * 枠の並び順を変える。手で並べた順（custom）に戻すときは、今見えている並びのまま手で並べた順にする。
 * 切り替えた途端に並びが変わらないよう、中のカードの z を今の並びの順に書き直す。
 */
export function sortFrame(
  raw: RawCanvas,
  catalog: CardCatalog,
  id: CanvasObjectId,
  sort: FrameSort,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const frame = frameById(canvas, id);
  if (frame === undefined || frame.sort === sort) return noChange;
  return settle(raw, catalog, {
    ...noChange,
    update: [
      { id, kind: "frame", sort },
      ...(sort === "custom" ? restack(frameMembers(canvas, frame), raw) : []),
    ],
  });
}

/**
 * ドラッグしたカードを、マウスの先が point の位置で枠に入れる。並びのどこに入れるかは before で決める。
 * 同じ枠の中のカードなら、並び替える。
 * 枠の中の並ぶ順は z で決めるので、枠の中のカードすべての z を、並べた順に書き直す。
 * 自動で並べる枠（auto）では、外から入れたカードは決まった順の位置に入り、auto のまま変えない。枠の中のカードを
 * 手で並べ替えたら、並べ替えた後の並びのまま、手で並べた順（custom）にする。
 * moves は 1 枚以上のカードにする。
 */
export function enterFrame(
  raw: RawCanvas,
  catalog: CardCatalog,
  canvas: Canvas,
  frame: Frame,
  moves: readonly Move[],
  point: Position,
): CanvasChange {
  const toOf = new Map(moves.map((m) => [m.id, m.to]));
  // position は、ドラッグした先にする
  const entering = canvas.cards.flatMap((c) => {
    const to = toOf.get(c.id);
    return to === undefined ? [] : [{ ...c, position: to }];
  });
  // 落とす先は、ドラッグする前の並び（canvas に描いている位置）で見る
  const cells = frameMembers(canvas, frame);
  const staying = cells.filter((c) => !toOf.has(c.id));
  // 並びは、つかんでいるカード（マウスの先にあるもの）の位置で決める。複数をドラッグしていても 1 つで決める
  const held = entering.find((c) => contains(c.position, CARD_SIZE, point)) ?? entering[0];
  const heldIndex = cells.findIndex((c) => c.id === held.id);
  const at = before(cells, held.position, heldIndex).filter((c) => !toOf.has(c.id)).length;
  const order = [...staying.slice(0, at), ...entering, ...staying.slice(at)];
  // 前から枠の中にあったカードどうしの並びが変わった。外から入れたカードは比べない。決まった順の位置に入り、
  // 枠の中のカードと一緒にドラッグしても並べ替えたことにはしないため
  const reordered =
    frame.sort !== "custom" &&
    order.filter((c) => frame.members.includes(c.id)).some((c, index) => cells[index].id !== c.id);
  return settle(raw, catalog, {
    ...noChange,
    update: [
      ...restack(order, raw).map((patch) => ({ ...patch, frame: frame.id })),
      ...(reordered ? [{ id: frame.id, kind: "frame" as const, sort: "custom" as const }] : []),
    ],
  });
}

/** 枠の中のカードに、order の並びのまま、いちばん上に重なる z を振る変更。枠の中の並ぶ順は z で決めるため。 */
const restack = (order: readonly PlacedCard[], raw: RawCanvas) =>
  raise(
    order.map(({ id, kind }, index) => ({ id, kind, z: index })),
    raw.objects,
  );

/**
 * 並べたマスのうち、つかんでいるカードより前に来るもの。held はつかんでいるカードの今の左上で、heldIndex は
 * 元にいたマス（枠の外から入れるなら -1）。
 * - 同じ枠の中で動かすときは、ほかのカードに半分より多く重ねたら、そのカードと入れ替わる。後ろのカードには held の
 *   右の端が、前のカードには左の端が、元の並びでのマスの中心を越えたら重ねたとみなす。ドラッグしている間は入れ替えた
 *   後の並びを見せるので、戻すときは、入れ替わって描かれている相手に (半分 - マスの隙間) より多く重ねたときに戻る。
 *   入れ替わる境目と戻る境目を同じ位置にし、ドラッグしたものの位置だけで並びが決まるようにするため。
 * - 枠の外から入れるときは、held の中心がマスの中心より右にあるものを前とみなす。
 * 行は held の中心の高さで決め、行の間やいちばん下より下にあれば、その上の行に入れる。
 */
function before(cells: readonly PlacedCard[], held: Position, heldIndex: number): PlacedCard[] {
  const left = held.x;
  const right = held.x + CARD_WIDTH;
  const center = { x: (left + right) / 2, y: held.y + CARD_HEIGHT / 2 };
  const tops = [...new Set(cells.map((c) => c.position.y))];
  const row = tops.findLast((top) => top <= center.y) ?? tops.at(0);
  if (row === undefined) return [];
  const sameRowBefore = (index: number, cellCenter: number) => {
    if (heldIndex === -1) return cellCenter < center.x;
    return index < heldIndex ? cellCenter <= left : cellCenter < right;
  };
  return cells.filter(
    ({ position }, index) =>
      position.y < row || (position.y === row && sameRowBefore(index, position.x + CARD_WIDTH / 2)),
  );
}

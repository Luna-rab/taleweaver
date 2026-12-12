import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasItem,
  type Frame,
  interpretCanvas,
} from "@/features/canvas/domain/canvas/canvas";
import {
  contains,
  drawOrder,
  frameById,
  frameMembers,
  pileContaining,
  sizeOf,
} from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { restack, tidy } from "@/features/canvas/domain/commands/shared";
import type { FrameColor, FrameSort } from "@/features/canvas/domain/frame-settings";
import { CARD_WIDTH, type Size } from "@/features/canvas/domain/layout";
import type { Move, Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange, type ObjectPatch } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

// 枠の設定を変える操作と、枠にものを入れる操作。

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
  // 並べ直した位置を、中のものの position にも書く（tidy）
  return tidy(raw, catalog, { ...noChange, update: [{ id, kind: "frame", columns }] });
}

/**
 * 枠の並び順を変える。手で並べた順（custom）に戻すときは、今見えている並びのまま手で並べた順にする。
 * 切り替えた途端に並びが変わらないよう、中のものの z を今の並びの順に書き直す。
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
  return tidy(raw, catalog, {
    ...noChange,
    update: [
      { id, kind: "frame", sort },
      ...(sort === "custom"
        ? restack(frameMembers(canvas, frame), raw).map(({ item, z }) => ({
            id: item.id,
            kind: item.kind,
            z,
          }))
        : []),
    ],
  });
}

/**
 * ドラッグしたものを、マウスの先が point の位置で枠に入れる。並びのどこに入れるかは before で決める。
 * 同じ枠の中のものなら、並び替える。束の中のカードは、束から出して枠に入れる。
 * 枠の中の並ぶ順は z で決めるので、枠の中のものすべての z を、並べた順に書き直す。
 * 名前順の枠では、外から入れたものは名前の位置に入り、名前順のまま変えない。枠の中のものを手で並べ替えたら、
 * 並べ替えた後の並びのまま、手で並べた順（custom）にする。
 */
export function enterFrame(
  raw: RawCanvas,
  catalog: CardCatalog,
  canvas: Canvas,
  frame: Frame,
  moves: readonly Move[],
  point: Position,
): CanvasChange {
  const ids = new Set(moves.map((m) => m.id));
  // 束とその中のカードを両方ドラッグしていたら、束だけを入れる
  const entering = drawOrder(canvas).filter((i) => {
    if (!ids.has(i.id)) return false;
    const pile = pileContaining(canvas, i.id);
    return pile === undefined || !ids.has(pile.id);
  });
  // 落とす先は、ドラッグする前の並び（canvas に描いている位置）で見る
  const cells = frameMembers(canvas, frame);
  const staying = cells.filter((i) => !ids.has(i.id));
  // 並びは、つかんでいるもの（マウスの先にあるもの）の位置で決める。複数をドラッグしていても 1 つで決める
  const toOf = new Map(moves.map((m) => [m.id, m.to]));
  const rectOf = (i: CanvasItem) => ({ position: toOf.get(i.id) ?? i.position, size: sizeOf(i) });
  const held =
    entering.find((i) => {
      const r = rectOf(i);
      return contains(r.position, r.size, point);
    }) ?? entering.at(0);
  const at =
    held === undefined
      ? staying.length
      : before(
          cells,
          rectOf(held),
          cells.findIndex((c) => c.id === held.id),
        ).filter((i) => !ids.has(i.id)).length;
  const order = [...staying.slice(0, at), ...entering, ...staying.slice(at)];
  const raised = restack(order, raw);
  // 前から枠の中にあったものどうしの並びが変わった。外から入れたものは比べない。名前の位置に入り、
  // 枠の中のものと一緒にドラッグしても並べ替えたことにはしないため
  const members = new Set(cells.map((c) => c.id));
  const reordered =
    frame.sort !== "custom" &&
    order
      .filter((item) => members.has(item.id))
      .some((item, index) => cells[index]?.id !== item.id);
  return tidy(raw, catalog, {
    ...noChange,
    update: [
      ...raised.map(({ item, z }): ObjectPatch =>
        item.kind === "card"
          ? { id: item.id, kind: "card", z, frame: frame.id, pile: null }
          : { id: item.id, kind: "pile", z, frame: frame.id },
      ),
      ...(reordered ? [{ id: frame.id, kind: "frame" as const, sort: "custom" as const }] : []),
    ],
  });
}

/**
 * 並べたマスのうち、つかんでいるもの（held）より前に来るもの。heldIndex は held が元にいたマスで、枠の外から
 * 入れるなら -1。
 * - 同じ枠の中で動かすときは、ほかのカードに半分より多く重ねたら、そのカードと入れ替わる。後ろのカードには held の
 *   右の端が、前のカードには左の端が、元の並びでのマスの中心を越えたら重ねたとみなす。ドラッグしている間は入れ替えた
 *   後の並びを見せるので、戻すときは、入れ替わって描かれている相手に (半分 - マスの隙間) より多く重ねたときに戻る。
 *   入れ替わる境目と戻る境目を同じ位置にし、ドラッグしたものの位置だけで並びが決まるようにするため。
 * - 枠の外から入れるときは、held の中心がマスの中心より右にあるものを前とみなす。
 * 行は held の中心の高さで決め、行の間やいちばん下より下にあれば、その上の行に入れる。
 */
function before<C extends { readonly position: Position }>(
  cells: readonly C[],
  held: { readonly position: Position; readonly size: Size },
  heldIndex: number,
): C[] {
  const left = held.position.x;
  const right = held.position.x + held.size.width;
  const center = { x: (left + right) / 2, y: held.position.y + held.size.height / 2 };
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

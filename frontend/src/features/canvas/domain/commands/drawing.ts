import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { remove } from "@/features/canvas/domain/commands/remove";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawText } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";
import { type InputPoint, strokeFrom } from "@/features/canvas/domain/stroke";
import type { TextSettings } from "@/features/canvas/domain/text-settings";

// ペンの線とテキストを置き、テキストを書き換える操作。どちらも枠に入らないので、枠の中の位置の書き直し（settle）は要らない。

/** 描いた線を 1 本置く。いちばん上に重ねる。点がなければ何もしない。 */
export function addStroke(
  raw: RawCanvas,
  input: readonly InputPoint[],
  ink: InkColor,
  width: number,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const shape = strokeFrom(input, width);
  if (shape === null) return noChange;
  return {
    ...noChange,
    add: raise([{ id: newId(), kind: "stroke", ...shape, ink, width, z: 0 }], raw.objects),
  };
}

/**
 * テキストを、左上が at に来るよう、いちばん上に置く。空白だけのテキストは置かない。
 * id は呼ぶ側が振る。置いたテキストを、届く前に選ぶため。
 */
export function addText(
  raw: RawCanvas,
  id: CanvasObjectId,
  at: Position,
  settings: TextSettings,
): CanvasChange {
  if (settings.text.trim() === "") return noChange;
  return {
    ...noChange,
    add: raise([{ id, kind: "text", position: at, z: 0, ...settings }], raw.objects),
  };
}

/**
 * テキストの中身・幅・文字の大きさ・色を書き換える。複数のテキストの文字の大きさや色をまとめて変えるときは、
 * 1 回の操作にする（元に戻すのも 1 回で済ませる）。変わった欄だけを書く。中身を空白だけにしたら、テキストを消す。
 * 同じ値を書くと、何も変わらない元に戻す操作が 1 つ増えるので書かない。
 */
export function editText(
  raw: RawCanvas,
  catalog: CardCatalog,
  ids: readonly CanvasObjectId[],
  settings: Partial<TextSettings>,
): CanvasChange {
  const texts = raw.objects.filter((o): o is RawText => o.kind === "text" && ids.includes(o.id));
  if (settings.text !== undefined && settings.text.trim() === "")
    return remove(
      raw,
      catalog,
      texts.map((t) => t.id),
    );
  return {
    ...noChange,
    update: texts.flatMap((text) => {
      const changed = Object.fromEntries(
        Object.entries(settings).filter(
          ([key, value]) => value !== undefined && text[key as keyof TextSettings] !== value,
        ),
      ) as Partial<TextSettings>;
      return Object.keys(changed).length === 0 ? [] : [{ id: text.id, kind: "text", ...changed }];
    }),
  };
}

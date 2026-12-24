import { CardEditionId } from "@/domain/value-objects/card-edition-id";
import { CardId } from "@/domain/value-objects/card-id";
import type { CardSide } from "@/domain/value-objects/card-side";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import type { CardCatalog, CatalogCard } from "@/features/canvas/domain/catalog-card";
import type { Dragged } from "@/features/canvas/domain/commands/move";
import { DEFAULT_FRAME_SETTINGS, type FrameSort } from "@/features/canvas/domain/frame-settings";
import type { Move } from "@/features/canvas/domain/position";
import { applyChange, type CanvasChange } from "@/features/canvas/domain/raw/change";
import type {
  RawCanvas,
  RawCard,
  RawFrame,
  RawStroke,
  RawText,
} from "@/features/canvas/domain/raw/raw-canvas";
import { DEFAULT_TEXT_STYLE } from "@/features/canvas/domain/text-settings";

// domain と adapters のテストで使う、生の値の組み立て方。

export const id = CanvasObjectId;

export const card = (
  name: string,
  {
    x = 0,
    y = 0,
    z = 0,
    count = 1,
    side = "front",
    frame = null,
  }: {
    x?: number;
    y?: number;
    z?: number;
    count?: number;
    side?: CardSide;
    frame?: string | null;
  } = {},
): RawCard => ({
  id: id(name),
  kind: "card",
  cardId: CardId(`card-${name}`),
  editionId: CardEditionId(`edition-${name}`),
  position: { x, y },
  z,
  count,
  side,
  frame: frame === null ? null : id(frame),
});

export const frame = (
  name: string,
  {
    x = 0,
    y = 0,
    z = 0,
    columns = DEFAULT_FRAME_SETTINGS.columns,
    sort = DEFAULT_FRAME_SETTINGS.sort,
  }: { x?: number; y?: number; z?: number; columns?: number | null; sort?: FrameSort } = {},
): RawFrame => ({
  ...DEFAULT_FRAME_SETTINGS,
  id: id(name),
  kind: "frame",
  position: { x, y },
  z,
  name: `枠 ${name}`,
  columns,
  sort,
});

/** (x, y) を左上に、点 (0,0)→(10,0) の横線を描く。 */
export const stroke = (
  name: string,
  { x = 0, y = 0, z = 0 }: { x?: number; y?: number; z?: number } = {},
): RawStroke => ({
  id: id(name),
  kind: "stroke",
  position: { x, y },
  z,
  points: [
    [0, 0],
    [10, 0],
  ],
  ink: "black",
  width: 4,
});

export const text = (
  name: string,
  { x = 0, y = 0, z = 0 }: { x?: number; y?: number; z?: number } = {},
): RawText => ({
  ...DEFAULT_TEXT_STYLE,
  id: id(name),
  kind: "text",
  position: { x, y },
  z,
  text: `テキスト ${name}`,
});

export const raw = (...objects: RawCanvas["objects"]): RawCanvas => ({ objects });

/** キャンバスにあるものを、moves のとおりにドラッグしている。 */
export const moving = (...moves: Move[]): Dragged => ({ kind: "objects", moves });

/** どのカードもカタログにない。並び順に関わらないテストで使う。 */
export const emptyCatalog: CardCatalog = new Map();

/** テストで見る値だけを渡して作る、カタログのカード。 */
export const catalogCard = (values: Partial<CatalogCard> = {}): CatalogCard => ({
  name: "Card",
  elements: ["NORM"],
  classes: [],
  types: ["ACTION"],
  subtypes: [],
  cost: { type: "reserve", value: 1 },
  level: null,
  life: null,
  power: null,
  durability: null,
  speed: null,
  effect: null,
  ...values,
});

/** cardId をキーに名前を渡して作るカタログ。名前のほかは同じなので、自動の並びは名前の順になる。 */
export const catalogOf = (names: Record<string, string>): CardCatalog =>
  new Map(Object.entries(names).map(([cardId, name]) => [CardId(cardId), catalogCard({ name })]));

/** 変更を書いた後に描くカード。下から上へ描く順。 */
export function drawn(before: RawCanvas, change: CanvasChange, catalog = emptyCatalog) {
  return interpretCanvas(applyChange(before, change), catalog).cards.map((c) => c.id);
}

/** 変更を書いた後の、枠ごとの中のカード。並ぶ順。 */
export function framed(before: RawCanvas, change: CanvasChange, catalog = emptyCatalog) {
  const canvas = interpretCanvas(applyChange(before, change), catalog);
  return Object.fromEntries(canvas.frames.map((f) => [f.id, f.members]));
}

/** 新しい id を p1・p2・p3 の順に振る。 */
export const newIds = () => {
  const ids = ["p1", "p2", "p3"].map(id);
  return () => ids.shift() ?? id("p-more");
};

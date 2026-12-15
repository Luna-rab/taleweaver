// Grand Archive のカードデータベース。取得元は https://api.gatcg.com 。
//
// 主キーはこちらで振り、API の id は source_id に分ける。API が id を振り直しても、カードを参照する
// 利用者のデータ（デッキなど）が壊れないようにするため。API の行とこちらの行も 1 対 1 ではない。
// 集約のルートとエディションの主キーは、イベントに載せるためアプリケーションが保存の前に UUID v7 で決める。
// source_id は大文字小文字だけが違う値が実在するので、小文字にそろえない。
//
// 集約の状態の列には既定値を置かない。値はどれもアプリケーションが決め（時刻も use case の now で決める）、
// 書いた state をそのまま API の応答にできるようにする。既定値を置くと、書き忘れた値を DB が黙って埋める。
//
// 集約のルートの version は楽観ロックの版番号。保存のたびに 1 上げ、読んだときの版と合わなければ保存しない。
//
// 列の値の規則（カード種別ごとにどの数値を持つか、ボードの名前の長さなど）は CHECK 制約にせず、
// value object と集約で確かめる。行を書くのはどれも集約を通した state で、規則を SQL と TypeScript の
// 2 か所に書くとずれるため。
//
// 両面カードはルールのとおり「2 つの面を持つ 1 枚のカード」として持ち、特性と画像を面のテーブルに置く。
// 場の外ではカードの特性は表の面だけで決まるので、カードを読むときは cardFronts を通す。

import { eq, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  pgView,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey();

const faceSide = (name: string) => text(name, { enum: ["front", "back"] });

const version = () => integer("version").notNull();

// 取得元から消えた時刻。NULL は取得元にある。行は消さずに残す。
const withdrawnAt = () => timestamp("withdrawn_at", { withTimezone: true });

/** カードを収録した商品（ブースター、スターターデッキ、プロモなど）。 */
export const cardSets = pgTable("card_sets", {
  id: id(),
  version: version(),
  sourceId: text("source_id").notNull().unique(),
  prefix: text("prefix").notNull().unique(),
  name: text("name").notNull(),
  language: text("language").notNull(),
  // NULL は発売日が未定。
  releaseDate: date("release_date"),
  sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }).notNull(),
});

/**
 * ルール上の 1 枚のカード。名前や効果は cardFaces が持つ。
 * デッキに入れる単位で、デッキのテーブルは面ではなくここを参照する。
 */
export const cards = pgTable("cards", {
  id: id(),
  version: version(),
  // フォーマットごとの枚数の上限（0 は禁止）。載っていないフォーマットは制限なし。
  legality: jsonb("legality").$type<Record<string, number>>().notNull(),
  withdrawnAt: withdrawnAt(),
});

/** カードの面。名前・種別・コスト・効果を持つ。片面のカードは表の面だけを持つ。 */
export const cardFaces = pgTable(
  "card_faces",
  {
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    side: faceSide("side").notNull(),
    sourceId: text("source_id").notNull().unique(),
    slug: text("slug").notNull().unique(),
    // 一意ではない。同じ名前のカードが複数ある。
    name: text("name").notNull(),

    // 先頭が代表の属性。
    elements: text("elements").array().notNull(),
    classes: text("classes").array().notNull(),
    types: text("types").array().notNull(),
    subtypes: text("subtypes").array().notNull(),

    costType: text("cost_type", { enum: ["memory", "reserve", "aria", "none"] }).notNull(),
    costValue: smallint("cost_value"),
    // API は X コストを -1 で返す。並べ替えに -1 が混ざらないよう、costValue を NULL にして分ける。
    costIsX: boolean("cost_is_x").notNull(),

    level: smallint("level"),
    life: smallint("life"),
    power: smallint("power"),
    durability: smallint("durability"),
    speed: text("speed", { enum: ["slow", "fast"] }),

    // API 独自の記法つきの効果文。
    effect: text("effect"),
    // effect から記法を外した検索用の文。
    effectRaw: text("effect_raw"),

    sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }).notNull(),
  },
  // 面はカードの中で表と裏で区別し、ほかの表から面を指すことはないので、面ごとの id は持たない。
  (t) => [primaryKey({ columns: [t.cardId, t.side] })],
);

/**
 * カードの表の面。カードの特性はここから読む。
 * cardFaces を面で絞らずに読むと、両面カードだけが 2 行になる。
 */
export const cardFronts = pgView("card_fronts").as((qb) =>
  qb.select().from(cardFaces).where(eq(cardFaces.side, "front")),
);

/** カードごとの公式の裁定と ERRATA。 */
export const cardRulings = pgTable(
  "card_rulings",
  {
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    // API は裁定に id を付けないので、カード内の並び順で識別する。
    position: smallint("position").notNull(),
    title: text("title"),
    addedOn: date("added_on").notNull(),
    description: text("description").notNull(),
  },
  (t) => [primaryKey({ columns: [t.cardId, t.position] })],
);

/**
 * あるカードが生成・参照する別のカード（召喚するトークンなど）。
 * 参照先はカードの id に解決せず、取得元の slug のまま持つ。行き先のない参照が取得元に実在し、
 * 未発売のカードを指す参照はそのカードを取り込めば何もしなくてもつながるため。読む側が card_faces.slug で引く。
 */
export const cardReferences = pgTable(
  "card_references",
  {
    fromCardId: uuid("from_card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    toSlug: text("to_slug").notNull(),
    kind: text("kind").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.fromCardId, t.toSlug, t.kind] }),
    index("card_references_to_slug_idx").on(t.toSlug),
  ],
);

/**
 * カードの印刷 1 種類。同じカードでもセットや絵柄が違えば別の行になる。
 * 画像やフレーバーは cardEditionFaces が持つ。
 * (setId, collectorNumber) は一意ではない。同じ番号の絵違いがある。
 */
export const cardEditions = pgTable(
  "card_editions",
  {
    id: id(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    setId: uuid("set_id")
      .notNull()
      .references(() => cardSets.id),
    // "001A" のような番号があるので文字列で持つ。
    collectorNumber: text("collector_number").notNull(),
    // 1=C 2=U 3=R 4=SR 5=UR 6=PR 7=CSR 8=CUR 9=CPR
    rarity: smallint("rarity").notNull(),
    // 取り下げたエディションは既定にしない。
    isDefault: boolean("is_default").notNull(),
    withdrawnAt: withdrawnAt(),
  },
  (t) => [
    index("card_editions_card_id_idx").on(t.cardId),
    index("card_editions_set_id_idx").on(t.setId),
    uniqueIndex("card_editions_default_idx")
      .on(t.cardId)
      .where(sql`${t.isDefault}`),
  ],
);

/**
 * 印刷の面。画像・イラストレーター・フレーバーを持つ。
 * 面の組はカードの面の組とそろえる（取り込みで確かめる）。
 * 効果文は持たない。API がエディションに返す効果文は印刷時点の古い文面で、ルールに使うのはカードの面の文面だから。
 */
export const cardEditionFaces = pgTable(
  "card_edition_faces",
  {
    editionId: uuid("edition_id")
      .notNull()
      .references(() => cardEditions.id, { onDelete: "cascade" }),
    side: faceSide("side").notNull(),
    sourceId: text("source_id").notNull().unique(),
    slug: text("slug").notNull().unique(),
    illustrator: text("illustrator"),
    collaborators: text("collaborators").array().notNull(),
    // エディションの値だけを持つ。API はカードにもフレーバーを返すが、それで補うと画像の文と食い違う。
    flavor: text("flavor"),
    imageSourcePath: text("image_source_path").notNull(),
    // NULL はまだ取得していない。
    imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
    sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.editionId, t.side] }),
    index("card_edition_faces_image_id_idx").on(t.imageId),
  ],
);

/**
 * 自前のストレージに保存した画像ファイル。何の画像かは持たず、使う側のテーブルが image_id で参照する。
 * 参照する側を消しても画像は残るので、どこからも参照されない画像はアプリケーションが消す。
 */
export const images = pgTable("images", {
  id: id(),
  version: version(),
  storageKey: text("storage_key").notNull().unique(),
  contentType: text("content_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  byteSize: integer("byte_size").notNull(),
  // 取得元の場所は持たない。場所は取得元がカードについて返す事実なので、card_edition_faces.image_source_path だけが持つ。
  // ETag は保存したファイルについての事実なので、参照する側ではなくここに置く。参照する側に置くと、
  // 画像を消しても ETag が残り、API が 304 を返し続けて取り直せなくなる。
  // NULL は取得元が ETag を返さなかった。
  sourceEtag: text("source_etag"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

/** ボードがあることと名前。カードの置き場所などの中身は collab のデータベースが持つ。 */
export const boards = pgTable(
  "boards",
  {
    id: id(),
    version: version(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    // 名前を変えた時刻。中身を変えても進まない。
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  // 一覧は created_at desc, id desc で読む。昇順の索引を後ろから読むと、その順（NULLS FIRST）にそのまま合う。
  // 索引を .desc() で作ると drizzle は NULLS LAST を付け、並び順と合わなくなる。
  (t) => [index("boards_created_at_id_idx").on(t.createdAt, t.id)],
);

/**
 * ボードが持つキャンバスの名前と並び順。中身は collab のデータベースが、キャンバスの id を名前にしたドキュメントに持つ。
 * 保存のたびにボードのキャンバスを全部消して入れ直す。id は collab のドキュメントの名前なので、入れ直しても変えない。
 */
export const boardCanvases = pgTable(
  "board_canvases",
  {
    id: id(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    // ボードの中の並び順。0 から詰めて振る。
    position: smallint("position").notNull(),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("board_canvases_board_id_position_idx").on(t.boardId, t.position)],
);

/**
 * イベントを受けて動く処理（ポリシー）の、まだ終わっていない仕事。イベントを出した集約の状態と同じ
 * トランザクションで積むので、状態だけが変わって仕事が失われることはない。イベントそのものは DB に残さない。
 * payload は処理が今の状態を読むための id だけを持つ。
 */
export const policyJobs = pgTable(
  "policy_jobs",
  {
    // アプリケーションが UUID v7 で振る。
    id: uuid("id").primaryKey(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    // この時刻を過ぎてから拾う。
    runAfter: timestamp("run_after", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    // NULL でなければ再試行をあきらめた。拾わない。
    failedAt: timestamp("failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("policy_jobs_run_after_idx")
      .on(t.runAfter)
      .where(sql`${t.failedAt} IS NULL`),
  ],
);

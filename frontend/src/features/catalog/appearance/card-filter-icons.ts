// 公式のカード検索（https://index.gatcg.com/search）が、選択肢とカードの数値に付ける画像。
// 取り込み元は https://cdn2.gatcg.com/i/ の elements/・types/・costs/・effects/。ファイル名の空白は - に替え、
// costs/ は 227px の元の画像を 50px に縮めてある。
const ICONS = import.meta.glob<string>("/src/assets/icons/*/*.{png,svg}", {
  eager: true,
  // no-inline がないと、4KB 未満の画像が data URL になって最初に読む JS に入る
  query: "?url&no-inline",
  import: "default",
});

const iconUrl = (directory: "elements" | "types" | "costs", v: string) =>
  ICONS[`/src/assets/icons/${directory}/${v.toLowerCase().replaceAll(" ", "-")}.png`] ?? null;

/** 属性のアイコンの URL。アイコンがなければ null。 */
export const elementIcon = (v: string) => iconUrl("elements", v);

/** タイプのアイコンの URL。アイコンがなければ null。REGALIA・UNIQUE・TOKEN・UNLOCKABLE には公式にもない。 */
export const typeIcon = (v: string) => iconUrl("types", v);

/** コストの種類のアイコンの URL。アイコンがなければ null。 */
export const costIcon = (v: string) => iconUrl("costs", v);

/** 数値のアイコンの URL。黒一色の SVG なので、マスクにして色を付ける。レベルには公式にもなく、Lv. と書く。 */
export const STAT_ICONS = {
  power: ICONS["/src/assets/icons/effects/sword.svg"]!,
  life: ICONS["/src/assets/icons/effects/heart.svg"]!,
  durability: ICONS["/src/assets/icons/effects/shield.svg"]!,
  speed: ICONS["/src/assets/icons/effects/thunder.svg"]!,
} as const;

/** 効果文の [REST] のアイコンの URL。黒い札の地まで描いてある。 */
export const REST_ICON = ICONS["/src/assets/icons/effects/rest.svg"]!;

// 公式のカード検索（https://index.gatcg.com/search）が選択肢に付ける画像。
// 取り込み元は https://cdn2.gatcg.com/i/ の elements/ と types/。ファイル名の空白は - に替えてある。
const ICONS = import.meta.glob<string>("/src/assets/icons/*/*.png", {
  eager: true,
  // no-inline がないと、4KB 未満の画像が data URL になって最初に読む JS に入る
  query: "?url&no-inline",
  import: "default",
});

const iconUrl = (directory: "elements" | "types", v: string) =>
  ICONS[`/src/assets/icons/${directory}/${v.toLowerCase().replaceAll(" ", "-")}.png`] ?? null;

/** 属性のアイコンの URL。アイコンがなければ null。 */
export const elementIcon = (v: string) => iconUrl("elements", v);

/** タイプのアイコンの URL。アイコンがなければ null。REGALIA・UNIQUE・TOKEN・UNLOCKABLE には公式にもない。 */
export const typeIcon = (v: string) => iconUrl("types", v);

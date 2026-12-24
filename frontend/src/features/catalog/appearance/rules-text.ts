/** 文の一片。カードに文字ではなく記号で印刷されるものは、kind で分ける。 */
export type RulesTextPart = {
  readonly bold: boolean;
  readonly italic: boolean;
} & (
  | { readonly kind: "text"; readonly text: string }
  /** 効果が働く条件（Class Bonus・Level 2+ など）。 */
  | { readonly kind: "condition"; readonly text: string }
  /** 払うコスト。数のほか X・LV・2+X もある。 */
  | { readonly kind: "cost"; readonly text: string }
  | { readonly kind: "power" | "life" | "rest" }
);

/** 取得元が文の中の記号を書く形。「(This object …)」のような補足の括弧や、条件でない [ ] は当てはまらない。 */
const SYMBOL =
  /(\[(?:POWER|LIFE|REST)\]|\[[^\]]*(?:Bonus|\d\+)[:\s]*\]|\((?:\d+|X|LV)(?:\+[XY])?\))/;

/**
 * 効果文やルーリングの文を、行ごとに、書体と記号で分ける。空の行は捨てる。name は文の中の CARDNAME に入れる名前。
 *
 * 取得元の文は ** で太字、* で斜体を切り替える。Markdown として読むと、「.) *」のように空白に隣り合う印や
 * 「****」が文字のまま残るので、印が出るたびに切り替えるだけにする。閉じ忘れた印は、その行の終わりで閉じる。
 */
export const rulesTextLines = (text: string, name: string): RulesTextPart[][] =>
  text
    .replaceAll("CARDNAME", name)
    // 文字として使われない U+FFF0 が紛れた文がある
    .replaceAll("\uFFF0", "")
    // 「+1 [POWER]」と「+1[POWER]」が混ざっている。カードはどちらも詰めて印刷する
    .replace(/([\dX]\**) +(?=\[(?:POWER|LIFE)\])/g, "$1")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map(toParts);

function toParts(line: string): RulesTextPart[] {
  // 印で分けると、奇数番目に印、偶数番目に文字が並ぶ
  const pieces = line.split(/(\*\*?)/);
  const isOpen = (mark: string, at: number) =>
    pieces.slice(0, at).filter((piece) => piece === mark).length % 2 === 1;
  return pieces.flatMap((piece, i) =>
    i % 2 === 1
      ? []
      : piece
          .split(SYMBOL)
          .filter((text) => text !== "")
          .map((text) => ({ ...toSymbol(text), bold: isOpen("**", i), italic: isOpen("*", i) })),
  );
}

function toSymbol(text: string) {
  if (!SYMBOL.test(text)) return { kind: "text", text } as const;
  if (text === "[POWER]") return { kind: "power" } as const;
  if (text === "[LIFE]") return { kind: "life" } as const;
  if (text === "[REST]") return { kind: "rest" } as const;
  if (text.startsWith("(")) return { kind: "cost", text: text.slice(1, -1) } as const;
  // 「[Class Bonus:]」「[Diana Bonus ]」と書かれた文がある
  return { kind: "condition", text: text.slice(1, -1).replace(/[:\s]+$/, "") } as const;
}

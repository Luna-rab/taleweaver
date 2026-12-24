/** 同じ書体で続く文字。 */
export type TextRun = {
  readonly text: string;
  readonly bold: boolean;
  readonly italic: boolean;
};

/**
 * 効果文や裁定の文を、行ごとに、書体の続く範囲に分ける。空の行は捨てる。name は文の中の CARDNAME に入れる名前。
 *
 * 取得元の文は ** で太字、* で斜体を切り替える。Markdown として読むと、「.) *」のように空白に隣り合う印や
 * 「****」が文字のまま残るので、印が出るたびに切り替えるだけにする。閉じ忘れた印は、その行の終わりで閉じる。
 */
export const rulesTextLines = (text: string, name: string): TextRun[][] =>
  text
    .replaceAll("CARDNAME", name)
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map(toRuns);

function toRuns(line: string): TextRun[] {
  // 印で分けると、奇数番目に印、偶数番目に文字が並ぶ
  const parts = line.split(/(\*\*?)/);
  const isOpen = (mark: string, at: number) =>
    parts.slice(0, at).filter((part) => part === mark).length % 2 === 1;
  return parts.flatMap((text, i) =>
    i % 2 === 1 || text === "" ? [] : [{ text, bold: isOpen("**", i), italic: isOpen("*", i) }],
  );
}

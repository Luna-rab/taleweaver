/**
 * 文の書き方をそろえる。取り込む名前・検索用の効果文（PlainEffectText）などと、使う人が打った検索語の両方をこれに通す。
 * 片方だけを通すと、同じ文でも検索で当たらなくなる。大文字と小文字は、比べるときに区別しないので残す。
 */
export function normalizeText(text: string): string {
  return (
    text
      // 全角の英数字と空白、ノーブレークスペースを半角にする
      .normalize("NFKC")
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      // 取得元の効果文に混ざっている、文字の割り当てがない符号
      .replaceAll("\u{fff0}", "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

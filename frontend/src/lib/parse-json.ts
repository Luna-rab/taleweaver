/** JSON として読めない文字列なら undefined を返す。読んだ値は zod で確かめてから使う。 */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

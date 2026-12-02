/** 重なり順を持つもの。 */
type Stacked = { readonly z: number };

/**
 * objects を、existing のどれよりも上に重ねる。最後に置いたり動かしたりしたものを上に描くため。
 * objects の中の上下は保つので、z は互いの上下を表すだけでよい。
 */
export function raise<O extends Stacked>(objects: readonly O[], existing: readonly Stacked[]): O[] {
  const top = Math.max(0, ...existing.map((o) => o.z));
  const bottomUp = objects.toSorted((a, b) => a.z - b.z);
  return objects.map((o) => ({ ...o, z: top + 1 + bottomUp.indexOf(o) }));
}

/**
 * 下から上へ描く順に並べるための比べ方。z が同じなら id の順にする。
 * 2 人が同時に動かすと同じ z になるので、どの画面でも同じ上下に描くため。
 */
export function compareStackOrder(
  a: Stacked & { readonly id: string },
  b: Stacked & { readonly id: string },
): number {
  return a.z - b.z || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

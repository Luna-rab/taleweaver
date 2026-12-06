/**
 * 並びの from 番目を、並びの slot 番目の前（slot が長さなら末尾）へ動かしたときの、動かした後の位置。
 * slot は動かす前の並びで数える。動かすものを抜くと後ろが 1 つ詰まるので、from より後ろの slot は 1 引く。
 */
export function reorderIndex(from: number, slot: number): number {
  return slot > from ? slot - 1 : slot;
}

import { createContext, type RefObject, use } from "react";

export const SidePanelElementContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

/** タブの中身から、右のパネル（タブの帯を含む枠）の要素を読む。パネルの外に何かを並べて出すときの基準にする。 */
export function useSidePanelElement(): RefObject<HTMLDivElement | null> {
  const element = use(SidePanelElementContext);
  if (element === null) throw new Error("SidePanelLayout のタブの中で呼ぶ");
  return element;
}

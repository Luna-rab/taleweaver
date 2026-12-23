import { createContext, use, useState } from "react";

import {
  loadCardSort,
  loadPanelBox,
  loadPanelOpen,
  loadTileSize,
  saveCardSort,
  savePanelBox,
  savePanelOpen,
  saveTileSize,
} from "@/features/canvas/adapters/panel-storage";
import type { TileSize } from "@/features/canvas/appearance/card-tile";
import type { PanelBox, Size } from "@/features/canvas/appearance/panel-box";
import { useIsMobile } from "@/hooks/use-mobile";
import type { CardSort } from "@/infrastructure/http/card-filter";

/** パネルを動かせる範囲（FloatingPanelArea）が、中のパネルに配るもの。 */
export type PanelArea = {
  readonly size: Size;
  /** 手前に出したことのあるパネルの id。後ろの要素ほど手前に描く。 */
  readonly order: readonly string[];
  /** パネルをいちばん手前に出す。 */
  readonly raise: (id: string) => void;
};

export const PanelAreaContext = createContext<PanelArea | null>(null);

export function usePanelArea(): PanelArea {
  const area = use(PanelAreaContext);
  if (area === null) throw new Error("FloatingPanelArea の下で呼ぶ");
  return area;
}

/**
 * 開いているパネル（FloatingPanel）が覆っている画面の範囲。呼んだときの DOM から読む。
 * PanelAreaContext で配ると、パネルを手前に出すたびにキャンバス全体が描き直されるため。
 */
export const openPanelRects = () =>
  Array.from(document.querySelectorAll("[data-floating-panel]:not([inert])"), (panel) =>
    panel.getBoundingClientRect(),
  );

/**
 * 読み直しても開閉を戻すパネルを、開いているか。覚えていなければ defaultOpen にする。
 * 狭い画面では、覚えた値によらず閉じて始める。パネルがキャンバスをほとんど覆うため。
 */
export function useSavedPanelOpen(
  id: string,
  defaultOpen: boolean,
): [open: boolean, setOpen: (open: boolean) => void] {
  const isMobile = useIsMobile();
  return useSaved(
    () => !isMobile && (loadPanelOpen(id) ?? defaultOpen),
    (next) => savePanelOpen(id, next),
  );
}

/** 「カードを追加」のパネルのカードの大きさ。変えるとブラウザに覚える。 */
export const useSavedTileSize = () =>
  useSaved<TileSize>(() => loadTileSize() ?? "medium", saveTileSize);

/** 「カードを追加」のパネルのカードの並べ方。変えるとブラウザに覚える。 */
export const useSavedCardSort = () =>
  useSaved<CardSort>(() => loadCardSort() ?? "nameAsc", saveCardSort);

/** 変えるたびに save でブラウザに覚える状態。 */
function useSaved<T>(
  initial: () => T,
  save: (value: T) => void,
): [value: T, setValue: (value: T) => void] {
  const [value, setValue] = useState(initial);
  return [
    value,
    (next) => {
      setValue(next);
      save(next);
    },
  ];
}

/** パネルの位置と大きさ。ドラッグの途中は setBox で動かすだけにし、離したときに saveBox でブラウザに覚える。 */
export function usePanelBox(id: string, defaultBox: PanelBox) {
  const [box, setBox] = useState(() => loadPanelBox(id) ?? defaultBox);
  return {
    box,
    setBox,
    saveBox: (next: PanelBox) => {
      setBox(next);
      savePanelBox(id, next);
    },
  };
}

import { useState } from "react";

import {
  loadPanelBox,
  loadPanelOpen,
  savePanelBox,
  savePanelOpen,
} from "@/features/canvas/adapters/add-card-panel";
import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * 右のパネルを開いているか。このブラウザに覚え、読み直しても戻す。
 * 狭い画面では、覚えた値によらず閉じて始める。パネルがキャンバスをほとんど覆うため。
 */
export function useAddCardOpen(): [open: boolean, setOpen: (open: boolean) => void] {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(() => !isMobile && loadPanelOpen());
  return [
    open,
    (next) => {
      setOpen(next);
      savePanelOpen(next);
    },
  ];
}

/** 右のパネルの位置と大きさ。ドラッグの途中は setBox で動かすだけにし、離したときに saveBox でブラウザに覚える。 */
export function useAddCardBox() {
  const [box, setBox] = useState(loadPanelBox);
  return {
    box,
    setBox,
    saveBox: (next: PanelBox) => {
      setBox(next);
      savePanelBox(next);
    },
  };
}

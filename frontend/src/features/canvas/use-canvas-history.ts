import { useSyncExternalStore } from "react";
import type * as Y from "yjs";

/** 自分の操作を元に戻し、やり直す関数と、それぞれ今できるか。history がまだなければ、どちらもできない。 */
export function useCanvasHistory(history: Y.UndoManager | null) {
  // UndoManager の stack-item-added などの event は使わない。戻す段がどれも他人に書き換えられていると、
  // 段だけが消えて event が出ない。transaction の終わりは、そのときも届く
  const subscribe = (onChange: () => void) => {
    history?.doc.on("afterTransaction", onChange);
    return () => history?.doc.off("afterTransaction", onChange);
  };
  return {
    undo: () => void history?.undo(),
    redo: () => void history?.redo(),
    canUndo: useSyncExternalStore(subscribe, () => history?.canUndo() ?? false),
    canRedo: useSyncExternalStore(subscribe, () => history?.canRedo() ?? false),
  };
}

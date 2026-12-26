import { useSyncExternalStore } from "react";

// 画面の幅では決めない。スマホを横に持つと幅が広がり、パソコンのウィンドウは細くできるため。
// CSS で分けるときは pointer-coarse: を使う。条件を変えたら、index.css の md も直す
const touch = () => window.matchMedia("(pointer: coarse)");

const subscribe = (onChange: () => void) => {
  const mql = touch();
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};

/**
 * 主に指で使う端末（スマホとタブレット）か。タッチパネルが付いていても、主にマウスかタッチパッドで使うパソコンは含めない。
 * 名前とファイルの場所は、shadcn の Sidebar が import するので変えない。
 */
export function useIsMobile() {
  return useSyncExternalStore(subscribe, () => touch().matches);
}

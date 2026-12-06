import { useSyncExternalStore } from "react";

const MOBILE_BREAKPOINT = 768;

const narrow = () => window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);

const subscribe = (onChange: () => void) => {
  const mql = narrow();
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};

/** 画面の幅が 768px より狭いか。幅が変わると描き直す。 */
export function useIsMobile() {
  return useSyncExternalStore(subscribe, () => narrow().matches);
}

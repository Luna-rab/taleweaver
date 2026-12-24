import { type RefObject, useLayoutEffect, useState } from "react";

/**
 * 要素を measure で測った値。要素の大きさか measure が変わると測り直す。
 * 最初の 1 回は initial を返すが、画面に出る前に測って描き直すので、initial で描いたものは見えない。
 */
export function useMeasured<T>(
  element: RefObject<HTMLElement | null>,
  measure: (element: HTMLElement) => T,
  initial: T,
): T {
  const [value, setValue] = useState(initial);
  useLayoutEffect(() => {
    const measured = element.current!;
    const update = () => {
      const next = measure(measured);
      setValue(() => next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(measured);
    return () => observer.disconnect();
  }, [element, measure]);
  return value;
}

import { useEffect, useState } from "react";

/**
 * value が ms の間変わらなかったときに、その値を返す。それまでは前の値を返す。
 * skipWait が true を返す変わり方（前に返した値, 今の値）では、待たずに今の値を返す。
 */
export function useDebouncedValue<T>(
  value: T,
  ms: number,
  skipWait?: (prev: T, next: T) => boolean,
): T {
  const [debounced, setDebounced] = useState(value);
  const skip = !Object.is(debounced, value) && (skipWait?.(debounced, value) ?? false);
  // 描いている間に揃える。effect で揃えると、一度は前の値で描いてしまう
  if (skip) setDebounced(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);

  return skip ? value : debounced;
}

import { useEffect, useState } from "react";

/**
 * value が delay ミリ秒のあいだ変わらなかったら、その値を返す。それまでと、value が変わった後は null を返す。
 * マウスが止まっている間はイベントが来ないので、時間はタイマーで測る。
 */
export function useDwell<T>(value: T | null, delay: number): T | null {
  const [settled, setSettled] = useState<T | null>(null);
  useEffect(() => {
    if (value === null) return;
    const timer = setTimeout(() => setSettled(value), delay);
    return () => {
      clearTimeout(timer);
      // 離れてから同じ値に戻ったときに、待たずに返さないよう忘れる
      setSettled(null);
    };
  }, [value, delay]);
  return settled === value ? settled : null;
}

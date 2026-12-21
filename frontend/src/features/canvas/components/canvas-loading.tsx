import { UnplugIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Loading } from "@/components/loading";
import { StatusMessage } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { canvasDotsStyle } from "@/features/canvas/appearance/canvas-dots";

/** collab と最初に同期できないまま、ここまで待ったら、つながらないことを伝える。 */
const UNREACHABLE_AFTER_MS = 10_000;

/**
 * キャンバスの代わりに出すものを、キャンバスと同じ点の背景の中央に置く。キャンバスの場所だと分かるようにするため。
 * 知らせは、点の上で読めるよう StatusMessage の card で出す。
 */
export function CanvasBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="grid size-full place-items-center p-6" style={canvasDotsStyle}>
      {children}
    </div>
  );
}

/**
 * キャンバスを描けるようになるまでの表示。ボードを読む間と、collab につないでカードを読み終えるまでの間に出す。
 * 続けて出しても、替わったように見えないよう同じ形にする。
 */
export function CanvasLoading() {
  return (
    <CanvasBackdrop>
      <Loading className="rounded-full bg-background px-4 py-1.5 shadow-sm ring-1 ring-foreground/10" />
    </CanvasBackdrop>
  );
}

/**
 * collab につないでいる間の表示。しばらく同期できなければ、つながらないことを伝える。
 * つなぎ直しは provider が裏で続けるので、つながればそのままキャンバスに替わる。
 */
export function CanvasConnecting() {
  const { t } = useTranslation();
  const [unreachable, setUnreachable] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setUnreachable(true), UNREACHABLE_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!unreachable) return <CanvasLoading />;

  return (
    <CanvasBackdrop>
      <StatusMessage
        icon={UnplugIcon}
        title={t("canvas.unreachable")}
        description={t("common.waitAndRetry")}
        variant="card"
      >
        <Button variant="outline" onClick={() => window.location.reload()}>
          {t("common.reload")}
        </Button>
      </StatusMessage>
    </CanvasBackdrop>
  );
}
